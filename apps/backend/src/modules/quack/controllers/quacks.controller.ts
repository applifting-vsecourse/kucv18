import { QuacksService } from '@/modules/quack/services/quacks.service';
import { User } from '@/shared/auth/decorators/user.decorator';
import { Identity } from '@/shared/auth/domain/identity';
import { AuthenticatedUserGuard } from '@/shared/auth/guards/authenticated-user.guard';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
  UsePipes,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiCookieAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CreateQuackDto } from './dto/create-quack.dto';
import { CreateReplyDto } from './dto/create-reply.dto';
import { LikeResponseDto } from './dto/like.response.dto';
import { ListQuacksQuery } from './dto/list-quacks.query';
import { QuackResponseDto } from './dto/quack.response.dto';

@ApiTags('quacks')
@Controller('quacks')
@UseGuards(AuthenticatedUserGuard)
@ApiCookieAuth()
@UsePipes(
  new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }),
)
export class QuacksController {
  constructor(private readonly quacksService: QuacksService) {}

  @Get()
  @ApiOperation({
    summary: 'List quacks, optionally filtered by text or author name',
  })
  @ApiResponse({ status: 200, type: [QuackResponseDto] })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async list(
    @User() user: Identity,
    @Query() query: ListQuacksQuery,
  ): Promise<QuackResponseDto[]> {
    const quacks = await this.quacksService.getQuacks(
      user,
      query.q,
      query.mine,
    );
    return quacks.map(QuackResponseDto.fromDomain);
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a quack, optionally with a poll' })
  @ApiResponse({ status: 201, type: QuackResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid quack or poll options' })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  async create(
    @User() user: Identity,
    @Body() body: CreateQuackDto,
  ): Promise<QuackResponseDto> {
    const quack = await this.quacksService.createQuack(user, {
      text: body.text,
      mood: body.mood,
      pollOptions: body.poll?.options,
    });
    return QuackResponseDto.fromDomain(quack);
  }

  @Get(':id')
  @ApiOperation({
    summary: 'Read one quack (or its tombstone) with its replies, oldest first',
  })
  @ApiResponse({ status: 200, type: QuackResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 404, description: 'Quack not found' })
  async getThread(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<QuackResponseDto> {
    return QuackResponseDto.fromDomain(
      await this.quacksService.getThread(user, id),
    );
  }

  @Post(':id/replies')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Reply to a quack (text and optional mood)' })
  @ApiResponse({ status: 201, type: QuackResponseDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid reply, or the quack is itself a reply',
  })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 404, description: 'Quack not found' })
  @ApiResponse({ status: 409, description: 'The quack was deleted' })
  async reply(
    @User() user: Identity,
    @Param('id') id: string,
    @Body() body: CreateReplyDto,
  ): Promise<QuackResponseDto> {
    const reply = await this.quacksService.createReply(user, id, {
      text: body.text,
      mood: body.mood,
    });
    return QuackResponseDto.fromDomain(reply);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary:
      'Delete a quack or reply (its author or an admin). A quack that has replies is kept as an empty tombstone.',
  })
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({
    status: 403,
    description: 'Not your quack and you are not an admin',
  })
  @ApiResponse({ status: 404, description: 'Quack not found' })
  async remove(@User() user: Identity, @Param('id') id: string): Promise<void> {
    await this.quacksService.deleteQuack(user, id);
  }

  @Put(':id/like')
  @ApiOperation({
    summary:
      'Like a quack or reply as the signed-in user. Liking twice is a no-op.',
  })
  @ApiResponse({ status: 200, type: LikeResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 404, description: 'Quack not found' })
  @ApiResponse({ status: 409, description: 'The quack was deleted' })
  async like(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<LikeResponseDto> {
    return LikeResponseDto.fromDomain(
      await this.quacksService.likeQuack(user, id),
    );
  }

  @Delete(':id/like')
  @ApiOperation({
    summary:
      "Take back the signed-in user's like. Without a like it is a no-op.",
  })
  @ApiResponse({ status: 200, type: LikeResponseDto })
  @ApiResponse({ status: 401, description: 'Not signed in' })
  @ApiResponse({ status: 404, description: 'Quack not found' })
  @ApiResponse({ status: 409, description: 'The quack was deleted' })
  async unlike(
    @User() user: Identity,
    @Param('id') id: string,
  ): Promise<LikeResponseDto> {
    return LikeResponseDto.fromDomain(
      await this.quacksService.unlikeQuack(user, id),
    );
  }
}
