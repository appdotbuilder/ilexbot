import { db } from '../db';
import { userProgressTable, usersTable, topicsTable } from '../db/schema';
import { type UpdateProgressInput, type UserProgress } from '../schema';
import { eq, and } from 'drizzle-orm';

export const updateUserProgress = async (input: UpdateProgressInput): Promise<UserProgress> => {
  try {
    // First, validate that user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Validate that topic exists
    const topicExists = await db.select({ id: topicsTable.id })
      .from(topicsTable)
      .where(eq(topicsTable.id, input.topic_id))
      .execute();

    if (topicExists.length === 0) {
      throw new Error(`Topic with id ${input.topic_id} not found`);
    }

    // Check if progress record already exists
    const existingProgress = await db.select()
      .from(userProgressTable)
      .where(and(
        eq(userProgressTable.user_id, input.user_id),
        eq(userProgressTable.topic_id, input.topic_id)
      ))
      .execute();

    let result;

    if (existingProgress.length > 0) {
      // Update existing record
      const updateData: any = {
        completion_status: input.completion_status,
        updated_at: new Date(),
      };

      // Handle score - convert to string for numeric column
      if (input.score !== undefined) {
        updateData.score = input.score.toString();
      }

      // Set completed_at timestamp when status is 'completed'
      if (input.completion_status === 'completed') {
        updateData.completed_at = new Date();
      } else if (input.completion_status === 'not_started' || input.completion_status === 'in_progress') {
        // Clear completed_at if status changes back
        updateData.completed_at = null;
      }

      const updateResult = await db.update(userProgressTable)
        .set(updateData)
        .where(and(
          eq(userProgressTable.user_id, input.user_id),
          eq(userProgressTable.topic_id, input.topic_id)
        ))
        .returning()
        .execute();

      result = updateResult[0];
    } else {
      // Create new progress record
      const insertData: any = {
        user_id: input.user_id,
        topic_id: input.topic_id,
        completion_status: input.completion_status,
      };

      // Handle score - convert to string for numeric column
      if (input.score !== undefined) {
        insertData.score = input.score.toString();
      }

      // Set completed_at timestamp when status is 'completed'
      if (input.completion_status === 'completed') {
        insertData.completed_at = new Date();
      }

      const insertResult = await db.insert(userProgressTable)
        .values(insertData)
        .returning()
        .execute();

      result = insertResult[0];
    }

    // Convert numeric fields back to numbers before returning
    return {
      ...result,
      score: result.score ? parseFloat(result.score) : null
    };
  } catch (error) {
    console.error('User progress update failed:', error);
    throw error;
  }
};