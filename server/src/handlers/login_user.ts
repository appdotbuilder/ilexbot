import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginUserInput, type AuthResponse } from '../schema';
import { eq } from 'drizzle-orm';

export const loginUser = async (input: LoginUserInput): Promise<AuthResponse> => {
  try {
    // Find user by email
    const users = await db.select()
      .from(usersTable)
      .where(eq(usersTable.email, input.email))
      .execute();

    if (users.length === 0) {
      throw new Error('Invalid email or password');
    }

    const user = users[0];

    // In a real implementation, you would verify password hash here
    // For this example, we'll do a simple password comparison
    // In production, use bcrypt.compare(input.password, user.password_hash)
    if (input.password !== user.password_hash) {
      throw new Error('Invalid email or password');
    }

    // Return user data without password hash
    const { password_hash, ...userWithoutPassword } = user;
    
    return {
      user: {
        ...userWithoutPassword,
        password_hash: '' // Required by schema but empty for security
      },
      token: 'jwt-token-placeholder' // In production, generate actual JWT
    };
  } catch (error) {
    console.error('User login failed:', error);
    throw error;
  }
};