import { db } from '../db';
import { topicsTable } from '../db/schema';
import { type Topic } from '../schema';
import { asc } from 'drizzle-orm';

export const getTopics = async (): Promise<Topic[]> => {
  try {
    // Fetch all topics from database, ordered by level then by id
    const results = await db.select()
      .from(topicsTable)
      .orderBy(asc(topicsTable.level), asc(topicsTable.id))
      .execute();

    // Return topics with proper type conversion
    return results.map(topic => ({
      ...topic,
      // All fields are already in correct format from database
      id: topic.id,
      level: topic.level,
      name: topic.name,
      description: topic.description,
      created_at: topic.created_at
    }));
  } catch (error) {
    console.error('Failed to fetch topics:', error);
    throw error;
  }
};