import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MediaModule } from '../media/media.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RecipeCardsController } from './recipe-cards.controller';
import { RecipeCardsService } from './recipe-cards.service';
import { RecipeImagesService } from './recipe-images.service';
import { RecipesController } from './recipes.controller';
import { RecipesService } from './recipes.service';

@Module({
  imports: [AuthModule, PrismaModule, MediaModule],
  // RecipeCardsController first: its `cards` routes must win over `:id`.
  controllers: [RecipeCardsController, RecipesController],
  providers: [RecipeImagesService, RecipesService, RecipeCardsService],
})
export class RecipesModule {}
