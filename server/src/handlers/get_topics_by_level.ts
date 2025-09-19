import { db } from '../db';
import { topicsTable } from '../db/schema';
import { type Topic } from '../schema';
import { eq } from 'drizzle-orm';

export const getTopicsByLevel = async (level: number): Promise<Topic[]> => {
  try {
    // Validate level is within allowed range
    if (level < 1 || level > 3) {
      throw new Error('Level must be between 1 and 3');
    }

    // Fetch topics filtered by level
    const results = await db.select()
      .from(topicsTable)
      .where(eq(topicsTable.level, level))
      .execute();

    // Return the topics (no numeric conversions needed for this schema)
    return results;
  } catch (error) {
    console.error('Failed to get topics by level:', error);
    throw error;
  }
};