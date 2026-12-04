import { Module } from '@nestjs/common';
import { BusinessesModule } from '../businesses/businesses.module';
import { SubscriptionController } from './subscription.controller';
import { SubscriptionService } from './subscription.service';

@Module({ imports: [BusinessesModule], controllers: [SubscriptionController], providers: [SubscriptionService] })
export class SubscriptionModule {}
