"use server";

import { revalidatePath } from "next/cache";

import {
  createSession,
  destroySession,
  generateToken,
  getCurrentUser,
  hashPassword,
  requireUser,
  verifyPassword,
} from "@/server/auth";
import { prisma } from "@/server/db";
import { provisionUserWorkouts } from "@/server/provision";

import {
  changePasswordSchema,
  fail,
  firstIssue,
  idSchema,
  inviteSchema,
  signInSchema,
  signUpSchema,
  type ActionResult,
} from "./schemas";

/**
 * Cadastro só por convite. Sem um token válido, ninguém entra —
 * é o que mantém o app fechado mesmo estando na internet aberta.
 */
export async function signUp(input: {
  invite: string;
  name: string;
  email: string;
  password: string;
}): Promise<ActionResult<{ userId: string }>> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { invite, name, email, password } = parsed.data;

  const record = await prisma.invite.findUnique({ where: { token: invite } });
  if (!record) return fail("Convite inválido");
  if (record.usedById) return fail("Este convite já foi usado");
  if (record.revokedAt) return fail("Este convite foi cancelado");
  if (record.expiresAt && record.expiresAt.getTime() < Date.now()) {
    return fail("Este convite expirou");
  }

  const taken = await prisma.user.findUnique({ where: { email } });
  if (taken) return fail("Já existe uma conta com esse e-mail");

  const passwordHash = await hashPassword(password);

  // Usuário e baixa do convite andam juntos: nada de convite gasto sem conta.
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: { email, name, passwordHash },
      select: { id: true },
    });

    const claimed = await tx.invite.updateMany({
      where: { id: record.id, usedById: null, revokedAt: null },
      data: { usedById: created.id, usedAt: new Date() },
    });
    if (claimed.count === 0) {
      // Alguém usou o mesmo convite no intervalo: desfaz tudo.
      throw new Error("CONVITE_JA_USADO");
    }

    return created;
  }).catch((error: unknown) => {
    if (error instanceof Error && error.message === "CONVITE_JA_USADO") {
      return null;
    }
    throw error;
  });

  if (!user) return fail("Este convite já foi usado");

  // Fora da transação: são várias escritas e o banco é remoto.
  await provisionUserWorkouts(prisma, user.id);
  await createSession(user.id);

  revalidatePath("/", "layout");
  return { ok: true, data: { userId: user.id } };
}

export async function signIn(input: {
  email: string;
  password: string;
}): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { email, password } = parsed.data;

  const user = await prisma.user.findUnique({ where: { email } });

  // Mesma mensagem para e-mail inexistente e senha errada: não entregamos
  // quem tem conta aqui. E sempre gastamos o mesmo tempo verificando.
  const stored =
    user?.passwordHash ??
    "scrypt$16384$8$1$00000000000000000000000000000000$00";
  const valid = await verifyPassword(password, stored);

  if (!user || !valid) return fail("E-mail ou senha incorretos");

  await createSession(user.id);
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

export async function signOut(): Promise<ActionResult> {
  await destroySession();
  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/**
 * Troca a senha. Encerra as outras sessões: se a troca aconteceu porque
 * alguém mais sabia a senha antiga, esse alguém perde o acesso na hora.
 */
export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
}): Promise<ActionResult> {
  const user = await requireUser();

  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const record = await prisma.user.findUniqueOrThrow({
    where: { id: user.id },
    select: { passwordHash: true },
  });

  const valid = await verifyPassword(
    parsed.data.currentPassword,
    record.passwordHash,
  );
  if (!valid) return fail("Senha atual incorreta");

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(parsed.data.newPassword) },
  });

  await prisma.session.deleteMany({ where: { userId: user.id } });
  await createSession(user.id);

  revalidatePath("/", "layout");
  return { ok: true, data: undefined };
}

/** Cria um convite. Só o dono do app pode. */
export async function createInvite(input: {
  label?: string;
  expiresInDays?: number;
}): Promise<ActionResult<{ token: string }>> {
  const user = await getCurrentUser();
  if (!user) return fail("Faça login para continuar");
  if (!user.isOwner) return fail("Apenas o dono do app cria convites");

  const parsed = inviteSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const token = generateToken(18);
  const expiresAt = parsed.data.expiresInDays
    ? new Date(Date.now() + parsed.data.expiresInDays * 86_400_000)
    : null;

  await prisma.invite.create({
    data: {
      token,
      label: parsed.data.label || null,
      createdById: user.id,
      expiresAt,
    },
  });

  revalidatePath("/convites");
  return { ok: true, data: { token } };
}

export async function revokeInvite(
  inviteIdInput: string,
): Promise<ActionResult> {
  const user = await requireUser();
  if (!user.isOwner) return fail("Apenas o dono do app cancela convites");

  const parsed = idSchema.safeParse(inviteIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const invite = await prisma.invite.findUnique({ where: { id: parsed.data } });
  if (!invite) return fail("Convite não encontrado");
  if (invite.usedById) return fail("Convite já usado não pode ser cancelado");

  await prisma.invite.update({
    where: { id: invite.id },
    data: { revokedAt: new Date() },
  });

  revalidatePath("/convites");
  return { ok: true, data: undefined };
}
