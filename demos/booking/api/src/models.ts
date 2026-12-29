import { Field, ID, InputType, Int, ObjectType, registerEnumType } from '@nestjs/graphql';

@ObjectType()
export class ServiceModel {
  @Field(() => ID) id!: string;
  @Field() ru!: string;
  @Field() de!: string;
  @Field() en!: string;
  @Field(() => Int) minutes!: number;
  @Field(() => Int) price!: number;
}
@ObjectType()
export class MasterModel {
  @Field(() => ID) id!: string;
  @Field() name!: string;
  @Field(() => [ID]) skills!: string[];
  @Field(() => Int) dayOff!: number;
  @Field(() => Int) lunch!: number;
}
@ObjectType()
export class SalonModel {
  @Field(() => [ServiceModel]) services!: ServiceModel[];
  @Field(() => [MasterModel]) masters!: MasterModel[];
  @Field(() => [String]) dates!: string[];
  @Field(() => Int, { description: 'Минуты от полуночи по часам салона' }) now!: number;
}
@ObjectType()
export class SlotModel {
  @Field(() => Int) start!: number;
  @Field() free!: boolean;
}
@ObjectType()
export class AppointmentModel {
  @Field(() => ID) id!: string;
  @Field() date!: string;
  @Field(() => Int) start!: number;
  @Field(() => Int) minutes!: number;
  @Field(() => ID) serviceId!: string;
  @Field(() => ID) masterId!: string;
  @Field() guest!: string;
  @Field({ description: 'Запись сделал посетитель демо' }) own!: boolean;
}
export enum ChangeKind { BOOKED = 'BOOKED', MOVED = 'MOVED', CANCELLED = 'CANCELLED' }
registerEnumType(ChangeKind, { name: 'ChangeKind' });
@ObjectType()
export class ChangeModel {
  @Field(() => ChangeKind) kind!: ChangeKind;
  @Field(() => AppointmentModel) appointment!: AppointmentModel;
}
@InputType()
export class BookInput {
  @Field() date!: string;
  @Field(() => Int) start!: number;
  @Field(() => ID) serviceId!: string;
  @Field(() => ID, { nullable: true }) masterId?: string | null;
  @Field() guest!: string;
  @Field({ description: 'Один и тот же при повторной отправке' }) requestId!: string;
}
