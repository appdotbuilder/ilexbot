import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, topicsTable, userProgressTable } from '../db/schema';
import { getUserProgress } from '../handlers/get_user_progress';
import { eq } from 'drizzle-orm';

describe('getUserProgress', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should get user progress ordered by topic level and id', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        username: 'testuser',
        current_level: 2
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create topics with different levels
    const topicResults = await db.insert(topicsTable)
      .values([
        { level: 2, name: 'Topic B', description: 'Level 2 topic' },
        { level: 1, name: 'Topic A1', description: 'First level 1 topic' },
        { level: 1, name: 'Topic A2', description: 'Second level 1 topic' },
        { level: 3, name: 'Topic C', description: 'Level 3 topic' }
      ])
      .returning()
      .execute();

    // Create progress records with different statuses and scores
    await db.insert(userProgressTable)
      .values([
        {
          user_id: userId,
          topic_id: topicResults[1].id, // Level 1, first topic
          completion_status: 'completed',
          score: '95.50'
        },
        {
          user_id: userId,
          topic_id: topicResults[0].id, // Level 2 topic
          completion_status: 'in_progress',
          score: null
        },
        {
          user_id: userId,
          topic_id: topicResults[2].id, // Level 1, second topic
          completion_status: 'not_started',
          score: null
        },
        {
          user_id: userId,
          topic_id: topicResults[3].id, // Level 3 topic
          completion_status: 'completed',
          score: '87.25'
        }
      ])
      .execute();

    const result = await getUserProgress(userId);

    // Should return 4 progress records
    expect(result).toHaveLength(4);

    // Check ordering: level 1 topics first (ordered by id), then level 2, then level 3
    expect(result[0].topic_id).toEqual(topicResults[1].id); // Level 1, first topic (lower id)
    expect(result[0].completion_status).toEqual('completed');
    expect(result[0].score).toEqual(95.50);
    expect(typeof result[0].score).toBe('number');

    expect(result[1].topic_id).toEqual(topicResults[2].id); // Level 1, second topic (higher id)
    expect(result[1].completion_status).toEqual('not_started');
    expect(result[1].score).toBeNull();

    expect(result[2].topic_id).toEqual(topicResults[0].id); // Level 2 topic
    expect(result[2].completion_status).toEqual('in_progress');
    expect(result[2].score).toBeNull();

    expect(result[3].topic_id).toEqual(topicResults[3].id); // Level 3 topic
    expect(result[3].completion_status).toEqual('completed');
    expect(result[3].score).toEqual(87.25);
    expect(typeof result[3].score).toBe('number');

    // Verify all records have required fields
    result.forEach(progress => {
      expect(progress.id).toBeDefined();
      expect(progress.user_id).toEqual(userId);
      expect(progress.topic_id).toBeDefined();
      expect(progress.completion_status).toMatch(/^(not_started|in_progress|completed)$/);
      expect(progress.created_at).toBeInstanceOf(Date);
      expect(progress.updated_at).toBeInstanceOf(Date);
    });
  });

  it('should return empty array for user with no progress records', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        username: 'testuser',
        current_level: 1
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create topics but no progress records
    await db.insert(topicsTable)
      .values([
        { level: 1, name: 'Topic A', description: 'Level 1 topic' },
        { level: 2, name: 'Topic B', description: 'Level 2 topic' }
      ])
      .execute();

    const result = await getUserProgress(userId);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should handle user with mixed completion statuses correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        username: 'testuser',
        current_level: 2
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create topics
    const topicResults = await db.insert(topicsTable)
      .values([
        { level: 1, name: 'Topic A', description: 'Level 1 topic' },
        { level: 1, name: 'Topic B', description: 'Another level 1 topic' }
      ])
      .returning()
      .execute();

    // Create progress with different statuses and scores
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    
    await db.insert(userProgressTable)
      .values([
        {
          user_id: userId,
          topic_id: topicResults[0].id,
          completion_status: 'completed',
          score: '88.75',
          completed_at: yesterday
        },
        {
          user_id: userId,
          topic_id: topicResults[1].id,
          completion_status: 'in_progress',
          score: null,
          completed_at: null
        }
      ])
      .execute();

    const result = await getUserProgress(userId);

    expect(result).toHaveLength(2);

    // First record (completed)
    expect(result[0].completion_status).toEqual('completed');
    expect(result[0].score).toEqual(88.75);
    expect(result[0].completed_at).toBeInstanceOf(Date);

    // Second record (in progress)
    expect(result[1].completion_status).toEqual('in_progress');
    expect(result[1].score).toBeNull();
    expect(result[1].completed_at).toBeNull();
  });

  it('should throw error for non-existent user', async () => {
    const nonExistentUserId = 999;

    await expect(getUserProgress(nonExistentUserId))
      .rejects.toThrow(/User with id 999 not found/i);
  });

  it('should verify progress is saved correctly in database', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        username: 'testuser',
        current_level: 1
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create topic
    const topicResult = await db.insert(topicsTable)
      .values({
        level: 1,
        name: 'Test Topic',
        description: 'A topic for testing'
      })
      .returning()
      .execute();
    const topicId = topicResult[0].id;

    // Create progress record
    await db.insert(userProgressTable)
      .values({
        user_id: userId,
        topic_id: topicId,
        completion_status: 'completed',
        score: '92.30'
      })
      .execute();

    // Get progress via handler
    const result = await getUserProgress(userId);

    // Verify data in database matches handler result
    const dbProgress = await db.select()
      .from(userProgressTable)
      .where(eq(userProgressTable.user_id, userId))
      .execute();

    expect(dbProgress).toHaveLength(1);
    expect(result).toHaveLength(1);
    
    expect(result[0].user_id).toEqual(dbProgress[0].user_id);
    expect(result[0].topic_id).toEqual(dbProgress[0].topic_id);
    expect(result[0].completion_status).toEqual(dbProgress[0].completion_status);
    expect(result[0].score).toEqual(parseFloat(dbProgress[0].score!));
    expect(result[0].created_at).toEqual(dbProgress[0].created_at);
  });
});