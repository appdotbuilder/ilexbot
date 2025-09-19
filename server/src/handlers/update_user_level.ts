import { db } from '../db';
import { usersTable, userProgressTable, topicsTable } from '../db/schema';
import { type UpdateUserLevelInput, type User } from '../schema';
import { eq, and, count } from 'drizzle-orm';

export const updateUserLevel = async (input: UpdateUserLevelInput): Promise<User> => {
  try {
    // 1. Validate that user exists in database
    const existingUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (existingUsers.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    const user = existingUsers[0];

    // 2. Validate new_level is within range (already handled by Zod schema, but double-check)
    if (input.new_level < 1 || input.new_level > 3) {
      throw new Error(`Invalid level: ${input.new_level}. Must be between 1 and 3`);
    }

    // 3. Check if user has sufficient progress to advance to new level
    // Only check if they're advancing (not downgrading)
    if (input.new_level > user.current_level) {
      // For level advancement, check that user has completed topics at their current level
      const currentLevelTopicsQuery = await db.select({ count: count() })
        .from(topicsTable)
        .where(eq(topicsTable.level, user.current_level))
        .execute();

      const totalTopicsAtCurrentLevel = currentLevelTopicsQuery[0].count;

      if (totalTopicsAtCurrentLevel > 0) {
        const completedTopicsQuery = await db.select({ count: count() })
          .from(userProgressTable)
          .innerJoin(topicsTable, eq(userProgressTable.topic_id, topicsTable.id))
          .where(
            and(
              eq(userProgressTable.user_id, input.user_id),
              eq(topicsTable.level, user.current_level),
              eq(userProgressTable.completion_status, 'completed')
            )
          )
          .execute();

        const completedTopicsAtCurrentLevel = completedTopicsQuery[0].count;

        if (completedTopicsAtCurrentLevel < totalTopicsAtCurrentLevel) {
          throw new Error(`Cannot advance to level ${input.new_level}. Must complete all topics at current level ${user.current_level} first. Completed: ${completedTopicsAtCurrentLevel}/${totalTopicsAtCurrentLevel}`);
        }
      }
    }

    // 4. Update user's current_level and updated_at timestamp
    const result = await db.update(usersTable)
      .set({
        current_level: input.new_level,
        updated_at: new Date()
      })
      .where(eq(usersTable.id, input.user_id))
      .returning()
      .execute();

    // 5. Return updated user record (without password hash for security)
    const updatedUser = result[0];
    return {
      ...updatedUser,
      password_hash: '' // Never return password hash to client
    };
  } catch (error) {
    console.error('User level update failed:', error);
    throw error;
  }
};