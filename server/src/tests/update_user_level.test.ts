import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, topicsTable, userProgressTable } from '../db/schema';
import { type UpdateUserLevelInput } from '../schema';
import { updateUserLevel } from '../handlers/update_user_level';
import { eq, and } from 'drizzle-orm';

describe('updateUserLevel', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a test user
  const createTestUser = async (currentLevel = 1) => {
    const result = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        username: 'testuser',
        current_level: currentLevel
      })
      .returning()
      .execute();
    return result[0];
  };

  // Helper function to create test topics
  const createTestTopics = async () => {
    const topics = await db.insert(topicsTable)
      .values([
        {
          level: 1,
          name: 'Basic Grammar',
          description: 'Learn basic grammar rules'
        },
        {
          level: 1,
          name: 'Basic Vocabulary',
          description: 'Learn basic vocabulary'
        },
        {
          level: 2,
          name: 'Intermediate Grammar',
          description: 'Learn intermediate grammar rules'
        }
      ])
      .returning()
      .execute();
    return topics;
  };

  it('should update user level when user exists', async () => {
    const user = await createTestUser(1);
    
    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 2
    };

    const result = await updateUserLevel(testInput);

    expect(result.id).toEqual(user.id);
    expect(result.email).toEqual('test@example.com');
    expect(result.username).toEqual('testuser');
    expect(result.current_level).toEqual(2);
    expect(result.password_hash).toEqual(''); // Should be empty for security
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(result.created_at).toEqual(user.created_at);
  });

  it('should save updated level to database', async () => {
    const user = await createTestUser(1);
    
    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 3
    };

    await updateUserLevel(testInput);

    // Verify in database
    const updatedUsers = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, user.id))
      .execute();

    expect(updatedUsers).toHaveLength(1);
    expect(updatedUsers[0].current_level).toEqual(3);
    expect(updatedUsers[0].updated_at).toBeInstanceOf(Date);
    expect(updatedUsers[0].updated_at > user.updated_at).toBe(true);
  });

  it('should throw error when user does not exist', async () => {
    const testInput: UpdateUserLevelInput = {
      user_id: 999,
      new_level: 2
    };

    await expect(updateUserLevel(testInput)).rejects.toThrow(/User with id 999 not found/i);
  });

  it('should throw error for invalid level below 1', async () => {
    const user = await createTestUser(1);
    
    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 0 as any // TypeScript would prevent this, but testing runtime validation
    };

    await expect(updateUserLevel(testInput)).rejects.toThrow(/Invalid level: 0/i);
  });

  it('should throw error for invalid level above 3', async () => {
    const user = await createTestUser(1);
    
    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 4 as any // TypeScript would prevent this, but testing runtime validation
    };

    await expect(updateUserLevel(testInput)).rejects.toThrow(/Invalid level: 4/i);
  });

  it('should allow downgrading levels without progress check', async () => {
    const user = await createTestUser(3);
    
    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 1
    };

    const result = await updateUserLevel(testInput);

    expect(result.current_level).toEqual(1);
    expect(result.id).toEqual(user.id);
  });

  it('should allow advancing to same level', async () => {
    const user = await createTestUser(2);
    
    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 2
    };

    const result = await updateUserLevel(testInput);

    expect(result.current_level).toEqual(2);
    expect(result.id).toEqual(user.id);
  });

  it('should allow advancing when no topics exist at current level', async () => {
    const user = await createTestUser(1);
    // Don't create any topics
    
    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 2
    };

    const result = await updateUserLevel(testInput);

    expect(result.current_level).toEqual(2);
  });

  it('should allow advancing when all topics at current level are completed', async () => {
    const user = await createTestUser(1);
    const topics = await createTestTopics();
    
    // Complete all level 1 topics
    const level1Topics = topics.filter(t => t.level === 1);
    for (const topic of level1Topics) {
      await db.insert(userProgressTable)
        .values({
          user_id: user.id,
          topic_id: topic.id,
          completion_status: 'completed',
          score: '95.5'
        })
        .execute();
    }

    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 2
    };

    const result = await updateUserLevel(testInput);

    expect(result.current_level).toEqual(2);
  });

  it('should prevent advancing when not all topics at current level are completed', async () => {
    const user = await createTestUser(1);
    const topics = await createTestTopics();
    
    // Complete only one of the two level 1 topics
    const level1Topics = topics.filter(t => t.level === 1);
    await db.insert(userProgressTable)
      .values({
        user_id: user.id,
        topic_id: level1Topics[0].id,
        completion_status: 'completed',
        score: '85.0'
      })
      .execute();

    // Leave the second topic incomplete
    await db.insert(userProgressTable)
      .values({
        user_id: user.id,
        topic_id: level1Topics[1].id,
        completion_status: 'in_progress'
      })
      .execute();

    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 2
    };

    await expect(updateUserLevel(testInput))
      .rejects.toThrow(/Cannot advance to level 2.*Must complete all topics.*Completed: 1\/2/i);
  });

  it('should handle user with some topics started but none completed', async () => {
    const user = await createTestUser(1);
    const topics = await createTestTopics();
    
    // Start but don't complete any level 1 topics
    const level1Topics = topics.filter(t => t.level === 1);
    await db.insert(userProgressTable)
      .values({
        user_id: user.id,
        topic_id: level1Topics[0].id,
        completion_status: 'in_progress'
      })
      .execute();

    const testInput: UpdateUserLevelInput = {
      user_id: user.id,
      new_level: 2
    };

    await expect(updateUserLevel(testInput))
      .rejects.toThrow(/Cannot advance to level 2.*Must complete all topics.*Completed: 0\/2/i);
  });
});