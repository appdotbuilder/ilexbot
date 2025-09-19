import { db } from '../db';
import { usersTable } from '../db/schema';
import { type UpdateUserProfileInput, type User } from '../schema';
import { eq, and, ne } from 'drizzle-orm';
import { SQL } from 'drizzle-orm';

export const updateUserProfile = async (input: UpdateUserProfileInput): Promise<User> => {
  try {
    // First, verify the user exists
    const existingUser = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (existingUser.length === 0) {
      throw new Error(`User with ID ${input.user_id} not found`);
    }

    // If username is being updated, check it's unique
    if (input.username !== undefined) {
      const usernameExists = await db.select()
        .from(usersTable)
        .where(
          and(
            eq(usersTable.username, input.username),
            ne(usersTable.id, input.user_id)
          )
        )
        .execute();

      if (usernameExists.length > 0) {
        throw new Error(`Username '${input.username}' is already taken`);
      }
    }

    // Build update values - only include fields that are provided
    const updateValues: any = {
      updated_at: new Date()
    };

    if (input.username !== undefined) {
      updateValues.username = input.username;
    }

    if (input.current_level !== undefined) {
      updateValues.current_level = input.current_level;
    }

    // Update the user record
    const result = await db.update(usersTable)
      .set(updateValues)
      .where(eq(usersTable.id, input.user_id))
      .returning()
      .execute();

    const updatedUser = result[0];
    
    // Return user without password hash
    return {
      id: updatedUser.id,
      email: updatedUser.email,
      password_hash: '', // Never return password hash to client
      username: updatedUser.username,
      current_level: updatedUser.current_level,
      created_at: updatedUser.created_at,
      updated_at: updatedUser.updated_at
    };
  } catch (error) {
    console.error('User profile update failed:', error);
    throw error;
  }
};