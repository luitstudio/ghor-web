import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import { SavedListingsService } from './saved-listings.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

// Saved properties. Every route acts on the caller's own list: no route takes a user id,
// so one member can never read or change another's. Any signed-in role can save.
@Controller('saved-listings')
@UseGuards(JwtAuthGuard)
export class SavedListingsController {
  constructor(private readonly saved: SavedListingsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.saved.list(user.userId);
  }

  // Just the ids, so clients can mark hearts on any page of cards.
  @Get('ids')
  ids(@CurrentUser() user: AuthenticatedUser) {
    return this.saved.ids(user.userId);
  }

  // Both writes are safe to repeat.
  @Post(':listingId')
  @HttpCode(200)
  save(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listingId', ParseUUIDPipe) listingId: string,
  ) {
    return this.saved.save(user.userId, listingId);
  }

  @Delete(':listingId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthenticatedUser,
    @Param('listingId', ParseUUIDPipe) listingId: string,
  ) {
    return this.saved.remove(user.userId, listingId);
  }
}
