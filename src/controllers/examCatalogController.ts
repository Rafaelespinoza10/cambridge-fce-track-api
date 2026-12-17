import 'reflect-metadata';
import type { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { errorResponse, successResponse } from '@lib/shared/response';
import { getAuthenticatedPayload } from '@lib/shared/jwt';
import { listExams } from '@lib/exams/exam-registry';
import { toExamSummary } from '@lib/exams/exam-summary';

// GET /practice/exams — static, in-memory; no DB access.
export async function listPracticeExams(
  event: APIGatewayProxyEvent,
): Promise<APIGatewayProxyResult> {
  if (getAuthenticatedPayload(event) === null) return errorResponse('Unauthorized', 401);
  return successResponse({ success: true, data: listExams().map(toExamSummary) }, 200);
}
