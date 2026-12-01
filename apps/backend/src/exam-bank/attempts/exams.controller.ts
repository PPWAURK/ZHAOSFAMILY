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
import { ExamAccessSettingsService } from '../access/exam-access-settings.service';

/**
 * Employee routes: any signed-in user may take active exams, unless
 * EXAM_EXAMINERS_ONLY limits them to users holding an exam permission.
 */
@Controller()
export class ExamsController {
  constructor(
    private readonly catalog: ExamCatalogService,
    private readonly attempts: ExamAttemptsService,
    private readonly sessionJoin: ExamSessionJoinService,
    private readonly registrations: ExamSessionRegistrationsService,
    private readonly access: ExamAccessSettingsService,
  ) {}

  private isOpenFor(request: AuthenticatedRequest): Promise<boolean> {
    const user = request.user!;
    return this.access.canTake(user.id, user.permissions ?? []);
  }

  /** Lists answer with nothing while locked; actions are refused. */
  private async assertOpen(request: AuthenticatedRequest): Promise<void> {
    if (!(await this.isOpenFor(request)))
      throw new ForbiddenException('EXAM_ONLINE_LOCKED');
  }

  /** Enter the examiner's 6-digit code to start or resume that session's paper. */
  @Post('exams/sessions/join')
  async joinSession(
    @Req() request: AuthenticatedRequest,
    @Body() dto: JoinExamSessionDto,
  ): Promise<ExamAttemptView> {
    await this.assertOpen(request);
    return this.sessionJoin.join(request.user!, dto.code);
  }

  /** Sessions the examiner put the signed-in user on, not yet closed. */
  @Get('exams/sessions/mine')
  async listMySessions(
    @Req() request: AuthenticatedRequest,
  ): Promise<MyExamSessionView[]> {
    if (!(await this.isOpenFor(request))) return [];
    return this.registrations.listMine(request.user!.id);
  }

  @Get('exams')
  async listExams(
    @Req() request: AuthenticatedRequest,
  ): Promise<ExamCardView[]> {
    if (!(await this.isOpenFor(request))) return [];
    return this.catalog.listAvailable(request.user!.id);
  }

  @Post('exams/:templateId/attempts')
  async start(
    @Req() request: AuthenticatedRequest,
    @Param('templateId', ParseIntPipe) templateId: number,
  ): Promise<ExamAttemptView> {
    await this.assertOpen(request);
    return this.attempts.start(request.user!, templateId);
  }

  @Get('exam-attempts/mine')
  async listMine(
    @Req() request: AuthenticatedRequest,
  ): Promise<MyAttemptView[]> {
    if (!(await this.isOpenFor(request))) return [];
    return this.catalog.listMine(request.user!.id);
  }

  @Get('exam-attempts/:id')
  async get(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
  ): Promise<ExamAttemptView> {
    await this.assertOpen(request);
    return this.attempts.get(request.user!, id);
  }

  @Put('exam-attempts/:id/answers')
  async saveAnswers(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ExamAnswersDto,
  ): Promise<{ savedAt: string }> {
    await this.assertOpen(request);
    return this.attempts.saveAnswers(request.user!, id, dto);
  }

  @Post('exam-attempts/:id/submit')
  async submit(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SubmitExamAnswersDto,
  ): Promise<ExamAttemptView> {
    await this.assertOpen(request);
    return this.attempts.submit(request.user!, id, dto);
  }

  /** Sectioned papers: skip the rest of the break and start the next section. */
  @Post('exam-attempts/:id/sections/start')
  async startSection(
    @Req() request: AuthenticatedRequest,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: StartExamSectionDto,
  ): Promise<ExamAttemptView> {
    await this.assertOpen(request);
    return this.attempts.startSection(request.user!, id, dto.sectionIndex);
  }
}
