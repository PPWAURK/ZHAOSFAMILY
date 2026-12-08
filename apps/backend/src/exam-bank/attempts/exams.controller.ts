import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { AuthenticatedRequest } from '../../auth/authenticated-request';
import {
  ExamAnswersDto,
  StartExamSectionDto,
  SubmitExamAnswersDto,
} from './dto/exam-answers.dto';
import type { ExamAttemptView } from './exam-attempt.view';
import { ExamAttemptsService } from './exam-attempts.service';
import type { ExamCardView, MyAttemptView } from './exam-catalog.view';
import { ExamCatalogService } from './exam-catalog.service';
import { JoinExamSessionDto } from '../sessions/dto/exam-session.dto';
import type { MyExamSessionView } from '../sessions/exam-session.view';
import { ExamSessionRegistrationsService } from '../sessions/exam-session-registrations.service';
import { ExamSessionJoinService } from '../sessions/exam-session-join.service';
import { canTakeExams } from '../access/exam-access';

/**
 * Candidate routes: open to exam candidates, examiners and question-bank
 * admins (see canTakeExams).
 */
@Controller()
export class ExamsController {
  constructor(
    private readonly catalog: ExamCatalogService,
    private readonly attempts: ExamAttemptsService,
    private readonly sessionJoin: ExamSessionJoinService,
    private readonly registrations: ExamSessionRegistrationsService,
  ) {}

  private isOpenFor(request: AuthenticatedRequest): boolean {
    return canTakeExams(request.user!.permissions ?? []);
  }

  /** Lists answer with nothing while locked; actions are refused. */
  private assertOpen(request: AuthenticatedRequest): void {
    if (!this.isOpenFor(request))
      throw new ForbiddenException('EXAM_ONLINE_LOCKED');
  }

  /** Enter the examiner's 6-digit code to start or resume that session's paper. */
  @Post('exams/sessions/join')
  joinSession(
    @Req() request: AuthenticatedRequest,
    @Body() dto: JoinExamSessionDto,
  ): Promise<ExamAttemptView> {
    this.assertOpen(request);
    return this.sessionJoin.join(request.user!, dto.code);
  }

  /** Sessions the examiner put the signed-in user on, not yet closed. */
  @Get('exams/sessions/mine')
  listMySessions(
    @Req() request: AuthenticatedRequest,
  ): Promise<MyExamSessionView[]> {
    if (!this.isOpenFor(request)) return Promise.resolve([]);
    return this.registrations.listMine(request.user!.id);
  }

  @Get('exams')
  listExams(@Req() request: AuthenticatedRequest): Promise<ExamCardView[]> {
    if (!this.isOpenFor(request)) return Promise.resolve([]);
    return this.catalog.listAvailable(request.user!.id);
  }

  @Post('exams/:templateId/attempts')
  start(
    @Req() request: AuthenticatedRequest,
    @Param('templateId', ParseIntPipe) templateId: number,
  ): Promise<ExamAttemptView> {
    this.assertOpen(request);
    return this.attempts.start(request.user!, templateId);
  }

  @Get('exam-attempts/mine')
  listMine(@Req() request: AuthenticatedRequest): Promise<MyAttemptView[]> {
    if (!this.isOpenFor(request)) return Promise.resolve([]);
    return this.catalog.listMine(request.user!.id);
  }

  @Get('exam-attempts/:id')
  get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ExamAttemptView> {
    this.assertOpen(request);
    return this.attempts.get(request.user!, id);
  }

  @Put('exam-attempts/:id/answers')
  saveAnswers(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ExamAnswersDto,
  ): Promise<{ savedAt: string }> {
    this.assertOpen(request);
    return this.attempts.saveAnswers(request.user!, id, dto);
  }

  @Post('exam-attempts/:id/submit')
  submit(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitExamAnswersDto,
  ): Promise<ExamAttemptView> {
    this.assertOpen(request);
    return this.attempts.submit(request.user!, id, dto);
  }

  /** Sectioned papers: skip the rest of the break and start the next section. */
  @Post('exam-attempts/:id/sections/start')
  startSection(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: StartExamSectionDto,
  ): Promise<ExamAttemptView> {
    this.assertOpen(request);
    return this.attempts.startSection(request.user!, id, dto.sectionIndex);
  }
}
