import { randomBytes } from 'node:crypto';
import argon2 from 'argon2';
import { env } from '../../config/env';
import { logger } from '../../config/logger';
import { AppError } from '../../utils/AppError';
import { RefreshToken } from '../auth/refreshToken.model';
import { toPublicUser, User } from './user.model';

export const hashPassword = (plain: string) => argon2.hash(plain, { type: argon2.argon2id });

/**
 * Creates the first admin from ADMIN_EMAIL / ADMIN_PASSWORD.
 * Idempotent: it never touches an existing admin.
 */
export async function seedAdminIfMissing(): Promise<'created' | 'exists' | 'skipped'> {
  if (await User.exists({ role: 'admin' })) return 'exists';
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    logger.warn('No admin exists and ADMIN_EMAIL / ADMIN_PASSWORD are not set; skipping the seed');
    return 'skipped';
  }
  await User.create({
    name: env.ADMIN_NAME,
    email: env.ADMIN_EMAIL,
    passwordHash: await hashPassword(env.ADMIN_PASSWORD),
    role: 'admin',
  });
  logger.info({ email: env.ADMIN_EMAIL }, 'Seeded the first admin account');
  return 'created';
}

export async function updateAccount(userId: string, input: { name?: string | undefined; email?: string | undefined }) {
  const user = await User.findById(userId);
  if (!user) throw AppError.notFound('Account not found');
  if (input.name) user.name = input.name;
  if (input.email) user.email = input.email;
  await user.save();
  return toPublicUser(user);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string) {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) throw AppError.notFound('Account not found');
  if (!(await argon2.verify(user.passwordHash, currentPassword))) {
    throw AppError.badRequest('Your current password is not correct', [
      { path: 'body.currentPassword', message: 'Incorrect password' },
    ]);
  }
  user.passwordHash = await hashPassword(newPassword);
  await user.save();
  // A new password signs out every other device.
  await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
}

export async function listTeam() {
  const users = await User.find({ isActive: true }).sort({ createdAt: 1 }).lean();
  return users.map((u) => toPublicUser(u as never));
}

/** Creates a dashboard login with a random password, shown once so the owner can pass it on. */
export async function addTeamMember(input: { name: string; email: string }) {
  if (await User.exists({ email: input.email })) {
    throw AppError.conflict('Someone already has a login with that e-mail address');
  }
  // 12 letters and digits, without look-alike characters.
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(12);
  const password = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
  const user = await User.create({ name: input.name, email: input.email, passwordHash: await hashPassword(password), role: 'admin' });
  return { user: toPublicUser(user), password };
}

export async function removeTeamMember(actorId: string, id: string) {
  if (actorId === id) throw AppError.badRequest('You cannot remove your own login');
  const user = await User.findById(id);
  if (!user || !user.isActive) throw AppError.notFound('Login not found');
  user.isActive = false;
  await user.save();
  await RefreshToken.updateMany({ userId: user._id, revokedAt: null }, { revokedAt: new Date() });
}
