import { describe, it } from 'node:test';
import * as assert from 'node:assert/strict';
import type { APIGatewayProxyEvent } from 'aws-lambda';
import { listPracticeExams } from './examCatalogController';

describe('GET /practice/exams', () => {
  it('rejects unauthenticated requests', async () => {
    const res = await listPracticeExams({ headers: {} } as unknown as APIGatewayProxyEvent);
    assert.equal(res.statusCode, 401);
  });
});
