import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { topicsTable } from '../db/schema';
import { getTopics } from '../handlers/get_topics';

// Test data for different levels
const testTopics = [
  {
    level: 1,
    name: 'My Daily Routine',
    description: 'Learn to discuss your daily activities and routines in English'
  },
  {
    level: 1,
    name: 'Shopping',
    description: 'Practice shopping conversations and vocabulary'
  },
  {
    level: 2,
    name: 'Telling Personal Experiences',
    description: 'Share and discuss personal experiences and stories'
  },
  {
    level: 3,
    name: 'A Tour Guide',
    description: 'Act as a tour guide showing places and providing information'
  }
];

describe('getTopics', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no topics exist', async () => {
    const result = await getTopics();
    
    expect(result).toBeArrayOfSize(0);
  });

  it('should fetch all topics from database', async () => {
    // Insert test topics
    await db.insert(topicsTable)
      .values(testTopics)
      .execute();

    const result = await getTopics();

    expect(result).toHaveLength(4);
    
    // Verify all expected topics are returned
    expect(result.map(t => t.name)).toContain('My Daily Routine');
    expect(result.map(t => t.name)).toContain('Shopping');
    expect(result.map(t => t.name)).toContain('Telling Personal Experiences');
    expect(result.map(t => t.name)).toContain('A Tour Guide');
  });

  it('should return topics with correct structure', async () => {
    // Insert one test topic
    await db.insert(topicsTable)
      .values([testTopics[0]])
      .execute();

    const result = await getTopics();
    const topic = result[0];

    // Verify all required fields are present and correct types
    expect(topic.id).toBeDefined();
    expect(typeof topic.id).toBe('number');
    expect(topic.level).toBe(1);
    expect(typeof topic.level).toBe('number');
    expect(topic.name).toBe('My Daily Routine');
    expect(typeof topic.name).toBe('string');
    expect(topic.description).toBe('Learn to discuss your daily activities and routines in English');
    expect(typeof topic.description).toBe('string');
    expect(topic.created_at).toBeInstanceOf(Date);
  });

  it('should return topics ordered by level then by id', async () => {
    // Insert topics in mixed order
    const mixedOrderTopics = [
      { level: 3, name: 'Level 3 Topic A', description: 'Advanced topic A' },
      { level: 1, name: 'Level 1 Topic B', description: 'Beginner topic B' },
      { level: 2, name: 'Level 2 Topic A', description: 'Intermediate topic A' },
      { level: 1, name: 'Level 1 Topic A', description: 'Beginner topic A' },
      { level: 2, name: 'Level 2 Topic B', description: 'Intermediate topic B' }
    ];

    await db.insert(topicsTable)
      .values(mixedOrderTopics)
      .execute();

    const result = await getTopics();

    // Verify ordering: level 1 topics first, then level 2, then level 3
    expect(result[0].level).toBe(1);
    expect(result[1].level).toBe(1);
    expect(result[2].level).toBe(2);
    expect(result[3].level).toBe(2);
    expect(result[4].level).toBe(3);

    // Within same level, should be ordered by id (insertion order in this case)
    const level1Topics = result.filter(t => t.level === 1);
    expect(level1Topics[0].id).toBeLessThan(level1Topics[1].id);

    const level2Topics = result.filter(t => t.level === 2);
    expect(level2Topics[0].id).toBeLessThan(level2Topics[1].id);
  });

  it('should handle topics with all difficulty levels', async () => {
    // Insert topics for all three levels
    const allLevelTopics = [
      { level: 1, name: 'Beginner Topic', description: 'Easy topic for beginners' },
      { level: 2, name: 'Intermediate Topic', description: 'Medium difficulty topic' },
      { level: 3, name: 'Advanced Topic', description: 'Challenging advanced topic' }
    ];

    await db.insert(topicsTable)
      .values(allLevelTopics)
      .execute();

    const result = await getTopics();

    // Verify we have topics for each level
    const levels = result.map(t => t.level);
    expect(levels).toContain(1);
    expect(levels).toContain(2);
    expect(levels).toContain(3);

    // Verify level constraints are respected
    result.forEach(topic => {
      expect(topic.level).toBeGreaterThanOrEqual(1);
      expect(topic.level).toBeLessThanOrEqual(3);
    });
  });

  it('should preserve topic descriptions correctly', async () => {
    const topicWithLongDescription = {
      level: 2,
      name: 'Complex Topic',
      description: 'This is a very detailed description that explains the learning objectives, expected outcomes, and various scenarios that students will encounter during this particular learning topic session.'
    };

    await db.insert(topicsTable)
      .values([topicWithLongDescription])
      .execute();

    const result = await getTopics();
    const topic = result[0];

    expect(topic.description).toBe(topicWithLongDescription.description);
    expect(topic.description.length).toBeGreaterThan(100); // Verify long description is preserved
  });
});