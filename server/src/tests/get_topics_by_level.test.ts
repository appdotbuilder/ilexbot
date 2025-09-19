import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { topicsTable } from '../db/schema';
import { getTopicsByLevel } from '../handlers/get_topics_by_level';

describe('getTopicsByLevel', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return topics filtered by level 1', async () => {
    // Create test topics across different levels
    await db.insert(topicsTable)
      .values([
        {
          level: 1,
          name: 'My Daily Routine',
          description: 'Learn to discuss your daily activities'
        },
        {
          level: 1,
          name: 'Shopping',
          description: 'Practice shopping conversations'
        },
        {
          level: 2,
          name: 'Personal Experiences',
          description: 'Share personal stories'
        },
        {
          level: 3,
          name: 'Tour Guide',
          description: 'Act as a tour guide'
        }
      ])
      .execute();

    const result = await getTopicsByLevel(1);

    expect(result).toHaveLength(2);
    expect(result[0].level).toBe(1);
    expect(result[1].level).toBe(1);
    expect(result[0].name).toBe('My Daily Routine');
    expect(result[1].name).toBe('Shopping');
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
  });

  it('should return topics filtered by level 2', async () => {
    // Create test topics
    await db.insert(topicsTable)
      .values([
        {
          level: 1,
          name: 'Basic Topic',
          description: 'Level 1 topic'
        },
        {
          level: 2,
          name: 'Intermediate Topic',
          description: 'Level 2 topic'
        },
        {
          level: 2,
          name: 'Another Intermediate',
          description: 'Another level 2 topic'
        }
      ])
      .execute();

    const result = await getTopicsByLevel(2);

    expect(result).toHaveLength(2);
    result.forEach(topic => {
      expect(topic.level).toBe(2);
      expect(topic.id).toBeDefined();
      expect(topic.created_at).toBeInstanceOf(Date);
    });
  });

  it('should return topics filtered by level 3', async () => {
    // Create test topics
    await db.insert(topicsTable)
      .values([
        {
          level: 2,
          name: 'Intermediate Topic',
          description: 'Level 2 topic'
        },
        {
          level: 3,
          name: 'Advanced Topic',
          description: 'Level 3 topic'
        }
      ])
      .execute();

    const result = await getTopicsByLevel(3);

    expect(result).toHaveLength(1);
    expect(result[0].level).toBe(3);
    expect(result[0].name).toBe('Advanced Topic');
    expect(result[0].description).toBe('Level 3 topic');
  });

  it('should return empty array when no topics exist for the level', async () => {
    // Create topics only for level 1
    await db.insert(topicsTable)
      .values([
        {
          level: 1,
          name: 'Basic Topic',
          description: 'Level 1 topic'
        }
      ])
      .execute();

    const result = await getTopicsByLevel(2);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should throw error for invalid level below 1', async () => {
    expect(async () => {
      await getTopicsByLevel(0);
    }).toThrow(/Level must be between 1 and 3/i);
  });

  it('should throw error for invalid level above 3', async () => {
    expect(async () => {
      await getTopicsByLevel(4);
    }).toThrow(/Level must be between 1 and 3/i);
  });

  it('should handle multiple topics across all levels correctly', async () => {
    // Create comprehensive test data
    await db.insert(topicsTable)
      .values([
        { level: 1, name: 'Level 1 Topic A', description: 'First level 1 topic' },
        { level: 1, name: 'Level 1 Topic B', description: 'Second level 1 topic' },
        { level: 2, name: 'Level 2 Topic A', description: 'First level 2 topic' },
        { level: 2, name: 'Level 2 Topic B', description: 'Second level 2 topic' },
        { level: 2, name: 'Level 2 Topic C', description: 'Third level 2 topic' },
        { level: 3, name: 'Level 3 Topic A', description: 'First level 3 topic' }
      ])
      .execute();

    // Test each level
    const level1Topics = await getTopicsByLevel(1);
    const level2Topics = await getTopicsByLevel(2);
    const level3Topics = await getTopicsByLevel(3);

    expect(level1Topics).toHaveLength(2);
    expect(level2Topics).toHaveLength(3);
    expect(level3Topics).toHaveLength(1);

    // Verify all topics have correct levels
    level1Topics.forEach(topic => expect(topic.level).toBe(1));
    level2Topics.forEach(topic => expect(topic.level).toBe(2));
    level3Topics.forEach(topic => expect(topic.level).toBe(3));
  });
});