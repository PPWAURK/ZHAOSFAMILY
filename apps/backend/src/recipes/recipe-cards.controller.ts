import {
  Controller,
  Get,
  Headers,
  Param,
  ParseIntPipe,
  Query,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthService } from '../auth/auth.service';
import { RecipeCardsService } from './recipe-cards.service';
import { resolveRecipeActor } from './recipe-actor';
import type { RecipeCardPageItem } from './recipes.types';

// Declared before RecipesController in the module so `cards` is not swallowed
// by the `:id` route.
@Controller('recipes/cards')
export class RecipeCardsController {
  constructor(
    private readonly authService: AuthService,
    private readonly recipeCardsService: RecipeCardsService,
  ) {}

  @Get()
  async list(
    @Headers('authorization') authorization: string | undefined,
    @Query('categoryId', new ParseIntPipe({ optional: true }))
    categoryId?: number,
  ): Promise<RecipeCardPageItem[]> {
    const actor = await resolveRecipeActor(this.authService, authorization);
    return this.recipeCardsService.listCards(actor, categoryId);
  }

  @Get(':id/pdf')
  async getPdf(
    @Headers('authorization') authorization: string | undefined,
    @Param('id', ParseIntPipe) id: number,
    @Res() response: Response,
  ): Promise<void> {
    const actor = await resolveRecipeActor(this.authService, authorization);
    const file = await this.recipeCardsService.getCardPdf(actor, id);

    response.setHeader('Content-Type', file.mimeType || 'application/pdf');
    response.setHeader('Content-Length', String(file.size));
    response.setHeader('Cache-Control', 'private, no-store');
    file.stream.pipe(response);
  }
}
