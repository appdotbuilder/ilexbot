import { db } from '../db';
import { userProgressTable, usersTable, topicsTable } from '../db/schema';
import { type UserProgress } from '../schema';
import { eq, asc } from 'drizzle-orm';

export const getUserProgress = async (userId: number): Promise<UserProgress[]> => {
  try {
    // First validate that the user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, userId))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${userId} not found`);
    }

    // Fetch all progress records for the specified user
    // Join with topics table to order by topic level and id
    const results = await db.select({
      id: userProgressTable.id,
      user_id: userProgressTable.user_id,
      topic_id: userProgressTable.topic_id,
      completion_status: userProgressTable.completion_status,
      score: userProgressTable.score,
      completed_at: userProgressTable.completed_at,
      created_at: userProgressTable.created_at,
      updated_at: userProgressTable.updated_at,
      topic_level: topicsTable.level
    })
      .from(userProgressTable)
      .innerJoin(topicsTable, eq(userProgressTable.topic_id, topicsTable.id))
      .where(eq(userProgressTable.user_id, userId))
      .orderBy(asc(topicsTable.level), asc(topicsTable.id))
      .execute();

    // Convert numeric fields back to numbers and return proper UserProgress objects
    return results.map(result => ({
      id: result.id,
      user_id: result.user_id,
      topic_id: result.topic_id,
      completion_status: result.completion_status,
      score: result.score ? parseFloat(result.score) : null,
      completed_at: result.completed_at,
      created_at: result.created_at,
      updated_at: result.updated_at
    }));
  } catch (error) {
    console.error('Get user progress failed:', error);
    throw error;
  }
};