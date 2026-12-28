import { Catch, UseFilters } from '@nestjs/common';
import { Args, Context, ID, Int, Mutation, Query, Resolver, Subscription, type GqlExceptionFilter } from '@nestjs/graphql';
import { PubSub } from 'graphql-subscriptions';
import { GraphQLError } from 'graphql';
import { AppointmentModel, BookInput, ChangeKind, ChangeModel, SalonModel, SlotModel } from './models.js';
import { MASTERS, Refusal, Rooms, SERVICES, salonNow, type Appointment } from './schedule.js';

export interface Ctx { room: string }

/** Отказ расписания — обычный ответ с понятным кодом, а не сбой сервера */
@Catch(Refusal)
export class RefusalFilter implements GqlExceptionFilter {
  catch(e: Refusal) { return new GraphQLError(e.code, { extensions: { code: e.code } }); }
}

@Resolver()
@UseFilters(new RefusalFilter())
export class BookingResolver {
  private readonly rooms = new Rooms();
  private readonly events = new PubSub();

  private tell(room: string, kind: ChangeKind, appointment: Appointment) {
    const copy = { ...appointment };
    void this.events.publish(room, { changed: { kind, appointment: copy } });
    return copy;
  }

  @Query(() => SalonModel)
  salon(@Context() c: Ctx): SalonModel {
    return { services: SERVICES, masters: MASTERS, dates: this.rooms.get(c.room).dates(), now: salonNow(Date.now()).minute };
  }
  @Query(() => [SlotModel])
  slots(@Context() c: Ctx, @Args('date') date: string, @Args('serviceId', { type: () => ID }) serviceId: string,
    @Args('masterId', { type: () => ID, nullable: true }) masterId: string | null): SlotModel[] {
    return this.rooms.get(c.room).slots(date, serviceId, masterId ?? null);
  }
  @Query(() => [AppointmentModel])
  day(@Context() c: Ctx, @Args('date') date: string): AppointmentModel[] {
    return this.rooms.get(c.room).day(date);
  }

  @Mutation(() => AppointmentModel)
  book(@Context() c: Ctx, @Args('input') input: BookInput): AppointmentModel {
    const { appointment, fresh } = this.rooms.get(c.room).book(input);
    return fresh ? this.tell(c.room, ChangeKind.BOOKED, appointment) : appointment;
  }
  @Mutation(() => AppointmentModel)
  move(@Context() c: Ctx, @Args('date') date: string, @Args('id', { type: () => ID }) id: string,
    @Args('masterId', { type: () => ID }) masterId: string, @Args('start', { type: () => Int }) start: number): AppointmentModel {
    return this.tell(c.room, ChangeKind.MOVED, this.rooms.get(c.room).move(date, id, masterId, start));
  }
  @Mutation(() => AppointmentModel)
  cancel(@Context() c: Ctx, @Args('date') date: string, @Args('id', { type: () => ID }) id: string): AppointmentModel {
    return this.tell(c.room, ChangeKind.CANCELLED, this.rooms.get(c.room).cancel(date, id));
  }

  @Subscription(() => ChangeModel)
  changed(@Context() c: Ctx) {
    this.rooms.get(c.room); // проверка ключа
    return this.events.asyncIterableIterator(c.room);
  }
}
