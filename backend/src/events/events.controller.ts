import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '@/auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '@/auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '@/auth/guards/roles.guard.js';
import { ZodValidationPipe } from '@/common/pipes/zod-validation.pipe.js';
import { UserRole } from '@/database/models/user.model.js';
import { type AddSeatsDto, addSeatsSchema } from '@/events/dto/add-seats.dto.js';
import { type CreateEventDto, createEventSchema } from '@/events/dto/create-event.dto.js';
import {
  type SearchEventsQueryDto,
  searchEventsQuerySchema,
} from '@/events/dto/search-events.dto.js';
import { type UpdateEventDto, updateEventSchema } from '@/events/dto/update-event.dto.js';
import {
  type DeleteEventResponse,
  type EventActionResponse,
  EventsService,
  type PaginatedEventsResponse,
} from '@/events/events.service.js';

@Controller('api/events')
@UseGuards(JwtAuthGuard)
export class EventsController {
  constructor(private readonly eventsService: EventsService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.CREATED)
  create(
    @Body(new ZodValidationPipe(createEventSchema)) dto: CreateEventDto,
  ): Promise<EventActionResponse> {
    return this.eventsService.create(dto);
  }

  @Get()
  @HttpCode(HttpStatus.OK)
  findAllUpcoming(
    @Query(new ZodValidationPipe(searchEventsQuerySchema)) query: SearchEventsQueryDto,
  ): Promise<PaginatedEventsResponse> {
    return this.eventsService.findAllUpcoming(query.page, query.limit);
  }

  @Get('search')
  @HttpCode(HttpStatus.OK)
  search(
    @Query(new ZodValidationPipe(searchEventsQuerySchema)) query: SearchEventsQueryDto,
  ): Promise<PaginatedEventsResponse> {
    return this.eventsService.search(query);
  }

  @Put(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateEventSchema)) dto: UpdateEventDto,
  ): Promise<EventActionResponse> {
    return this.eventsService.update(id, dto);
  }

  @Delete(':id')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<DeleteEventResponse> {
    return this.eventsService.remove(id);
  }

  @Post(':id/add-seats')
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @HttpCode(HttpStatus.OK)
  addSeats(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(addSeatsSchema)) dto: AddSeatsDto,
  ): Promise<EventActionResponse> {
    return this.eventsService.addSeats(id, dto);
  }
}
