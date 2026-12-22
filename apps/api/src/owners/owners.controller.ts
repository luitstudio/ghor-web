import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';
import { OwnersService } from './owners.service';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';

// Public owner profile (2026-12-22 public-marketplace decision): public fields and
// approved listings only — never phone, see OwnersService.getOwnerProfile.
@Controller('owners')
@UseGuards(OptionalJwtAuthGuard)
export class OwnersController {
  constructor(private readonly owners: OwnersService) {}

  @Get(':id')
  getOwner(@Param('id', ParseUUIDPipe) id: string) {
    return this.owners.getOwnerProfile(id);
  }
}
