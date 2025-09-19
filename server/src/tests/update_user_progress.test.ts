import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, topicsTable, userProgressTable } from '../db/schema';
import { type UpdateProgressInput } from '../schema';
import { updateUserProgress } from '../handlers/update_user_progress';
import { eq, and } from 'drizzle-orm';

// Test data setup
let testUserId: number;
let testTopicId: number;

const createTestUser = async () => {
  const result = await db.insert(usersTable)
    .values({
      email: 'test@example.com',
      password_hash: 'hashed_password',
      username: 'testuser',
      current_level: 1
    })
    .returning()
    .execute();
  return result[0].id;
};

const createTestTopic = async () => {
  const result = await db.insert(topicsTable)
    .values({
      level: 1,
      name: 'Test Topic',
      description: 'A topic for testing'
    })
    .returning()
    .execute();
  return result[0].id;
};

describe('updateUserProgress', () => {
  beforeEach(async () => {
    await createDB();
    testUserId = await createTestUser();
    testTopicId = await createTestTopic();
  });
  
  afterEach(resetDB);

  describe('creating new progress record', () => {
    it('should create new progress record when none exists', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'in_progress',
        score: 85.5
      };

      const result = await updateUserProgress(input);

      expect(result.user_id).toEqual(testUserId);
      expect(result.topic_id).toEqual(testTopicId);
      expect(result.completion_status).toEqual('in_progress');
      expect(result.score).toEqual(85.5);
      expect(typeof result.score).toBe('number');
      expect(result.completed_at).toBeNull();
      expect(result.id).toBeDefined();
      expect(result.created_at).toBeInstanceOf(Date);
      expect(result.updated_at).toBeInstanceOf(Date);
    });

    it('should create progress record with completed status and timestamp', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'completed',
        score: 92.0
      };

      const result = await updateUserProgress(input);

      expect(result.completion_status).toEqual('completed');
      expect(result.score).toEqual(92.0);
      expect(result.completed_at).toBeInstanceOf(Date);
      expect(result.completed_at).not.toBeNull();
    });

    it('should create progress record without score', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'not_started'
      };

      const result = await updateUserProgress(input);

      expect(result.completion_status).toEqual('not_started');
      expect(result.score).toBeNull();
      expect(result.completed_at).toBeNull();
    });
  });

  describe('updating existing progress record', () => {
    beforeEach(async () => {
      // Create initial progress record
      await db.insert(userProgressTable)
        .values({
          user_id: testUserId,
          topic_id: testTopicId,
          completion_status: 'not_started'
        })
        .execute();
    });

    it('should update existing progress record', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'in_progress',
        score: 75.0
      };

      const result = await updateUserProgress(input);

      expect(result.completion_status).toEqual('in_progress');
      expect(result.score).toEqual(75.0);
      expect(typeof result.score).toBe('number');
      expect(result.completed_at).toBeNull();
    });

    it('should update to completed status with timestamp', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'completed',
        score: 88.5
      };

      const result = await updateUserProgress(input);

      expect(result.completion_status).toEqual('completed');
      expect(result.score).toEqual(88.5);
      expect(result.completed_at).toBeInstanceOf(Date);
      expect(result.completed_at).not.toBeNull();
    });

    it('should clear completed_at when changing from completed to in_progress', async () => {
      // First, set to completed
      await db.update(userProgressTable)
        .set({
          completion_status: 'completed',
          completed_at: new Date(),
          score: '90'
        })
        .where(and(
          eq(userProgressTable.user_id, testUserId),
          eq(userProgressTable.topic_id, testTopicId)
        ))
        .execute();

      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'in_progress',
        score: 95.0
      };

      const result = await updateUserProgress(input);

      expect(result.completion_status).toEqual('in_progress');
      expect(result.score).toEqual(95.0);
      expect(result.completed_at).toBeNull();
    });

    it('should update score without changing completion status', async () => {
      // First, set initial state
      await db.update(userProgressTable)
        .set({
          completion_status: 'in_progress',
          score: '70'
        })
        .where(and(
          eq(userProgressTable.user_id, testUserId),
          eq(userProgressTable.topic_id, testTopicId)
        ))
        .execute();

      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'in_progress',
        score: 80.0
      };

      const result = await updateUserProgress(input);

      expect(result.completion_status).toEqual('in_progress');
      expect(result.score).toEqual(80.0);
      expect(result.completed_at).toBeNull();
    });
  });

  describe('database persistence', () => {
    it('should save progress to database correctly', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'completed',
        score: 95.5
      };

      const result = await updateUserProgress(input);

      // Query database directly to verify persistence
      const savedProgress = await db.select()
        .from(userProgressTable)
        .where(eq(userProgressTable.id, result.id))
        .execute();

      expect(savedProgress).toHaveLength(1);
      expect(savedProgress[0].user_id).toEqual(testUserId);
      expect(savedProgress[0].topic_id).toEqual(testTopicId);
      expect(savedProgress[0].completion_status).toEqual('completed');
      expect(parseFloat(savedProgress[0].score!)).toEqual(95.5);
      expect(savedProgress[0].completed_at).toBeInstanceOf(Date);
    });

    it('should not create duplicate progress records', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'in_progress',
        score: 60.0
      };

      // Create first progress record
      await updateUserProgress(input);

      // Update the same progress record
      const updatedInput: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'completed',
        score: 85.0
      };

      await updateUserProgress(updatedInput);

      // Verify only one record exists
      const allProgress = await db.select()
        .from(userProgressTable)
        .where(and(
          eq(userProgressTable.user_id, testUserId),
          eq(userProgressTable.topic_id, testTopicId)
        ))
        .execute();

      expect(allProgress).toHaveLength(1);
      expect(allProgress[0].completion_status).toEqual('completed');
      expect(parseFloat(allProgress[0].score!)).toEqual(85.0);
    });
  });

  describe('validation errors', () => {
    it('should throw error for non-existent user', async () => {
      const input: UpdateProgressInput = {
        user_id: 99999,
        topic_id: testTopicId,
        completion_status: 'in_progress'
      };

      await expect(updateUserProgress(input)).rejects.toThrow(/User with id 99999 not found/i);
    });

    it('should throw error for non-existent topic', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: 99999,
        completion_status: 'in_progress'
      };

      await expect(updateUserProgress(input)).rejects.toThrow(/Topic with id 99999 not found/i);
    });

    it('should throw error for both non-existent user and topic', async () => {
      const input: UpdateProgressInput = {
        user_id: 99999,
        topic_id: 99998,
        completion_status: 'in_progress'
      };

      // Should fail on user validation first
      await expect(updateUserProgress(input)).rejects.toThrow(/User with id 99999 not found/i);
    });
  });

  describe('edge cases', () => {
    it('should handle zero score correctly', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'completed',
        score: 0
      };

      const result = await updateUserProgress(input);

      expect(result.score).toEqual(0);
      expect(typeof result.score).toBe('number');
    });

    it('should handle decimal scores correctly', async () => {
      const input: UpdateProgressInput = {
        user_id: testUserId,
        topic_id: testTopicId,
        completion_status: 'in_progress',
        score: 87.75
      };

      const result = await updateUserProgress(input);

      expect(result.score).toEqual(87.75);
      expect(typeof result.score).toBe('number');
    });

    it('should handle all completion status values', async () => {
      const statuses: Array<'not_started' | 'in_progress' | 'completed'> = ['not_started', 'in_progress', 'completed'];

      for (const status of statuses) {
        const input: UpdateProgressInput = {
          user_id: testUserId,
          topic_id: testTopicId,
          completion_status: status,
          score: 50.0
        };

        const result = await updateUserProgress(input);
        expect(result.completion_status).toEqual(status);
        
        if (status === 'completed') {
          expect(result.completed_at).toBeInstanceOf(Date);
        } else {
          expect(result.completed_at).toBeNull();
        }
      }
    });
  });
});