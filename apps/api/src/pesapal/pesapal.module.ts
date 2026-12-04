import { Module } from '@nestjs/common';
import { PesapalController } from './pesapal.controller';
import { PesapalService } from './pesapal.service';

@Module({
  controllers: [PesapalController],
  providers: [PesapalService],
  exports: [PesapalService],
})
export class PesapalModule {}
