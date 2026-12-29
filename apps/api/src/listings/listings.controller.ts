import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ListingsService } from './listings.service';
import { CreateListingDto } from './dto/create-listing.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { BrowseListingsDto } from './dto/browse-listings.dto';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../auth/optional-jwt-auth.guard';
import { hasPermission } from '../auth/principal';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthenticatedUser } from '../auth/jwt.strategy';

// Public marketplace (2026-12-22 product decision, reverses root CLAUDE.md §7.4's
// login-first browsing): the approved-only reads below accept guests via
// OptionalJwtAuthGuard. Everything that creates, changes or reveals non-public data keeps
// JwtAuthGuard, declared per route.
@Controller('listings')
export class ListingsController {
  constructor(private readonly listings: ListingsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateListingDto) {
    return this.listings.create(user.userId, dto);
  }

  // Owner's "My Listings" tab (root CLAUDE.md, mobile design.md) — all statuses, own
  // rows only. Registered before `:id` so "mine" isn't parsed as a listing id.
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  findMine(@CurrentUser() user: AuthenticatedUser) {
    return this.listings.findMine(user.userId);
  }

  // Browse feed — approved-only, cursor-paginated, filterable. Public.
  @Get()
  @UseGuards(OptionalJwtAuthGuard)
  findApproved(@Query() query: BrowseListingsDto) {
    return this.listings.findApproved(query);
  }

  // Popular areas for the browse page — registered before `:id`.
  @Get('localities')
  @UseGuards(OptionalJwtAuthGuard)
  popularLocalities(@Query('city') city?: string, @Query('limit') limit?: string) {
    // 8 by default; ?limit= up to 100, for suggestions that must know every area.
    const n = Math.trunc(Number(limit));
    return this.listings.popularLocalities(city || 'Guwahati', n >= 1 ? Math.min(n, 100) : undefined);
  }

  // Create-listing location step: resolves a locality exactly as saving would (same
  // geocoder, cache and rate limit), so the owner previews the approximate area renters
  // will see. Read-only; returns { point: { latitude, longitude } | null } (wrapped so
  // the body is always JSON — a bare null serializes as an empty body). Before `:id`.
  @Get('geocode-preview')
  @UseGuards(JwtAuthGuard)
  async geocodePreview(@Query('locality') locality?: string) {
    return {
      point: await this.listings.geocodePreview(
        (locality ?? '').trim().slice(0, 100),
      ),
    };
  }

  // Map view pins — same filters as the feed, whole filtered set, no pagination.
  // Registered before `:id` so "map" isn't parsed as a listing id.
  @Get('map')
  @UseGuards(OptionalJwtAuthGuard)
  findMapPins(@Query() query: BrowseListingsDto) {
    return this.listings.findMapPins(query);
  }

  // Admin moderation routes moved to /admin/listings/* (console) and /legacy-admin/*
  // (legacy web admin) — Phase 0, 2026-09-29. Everything below is owner/seeker-facing;
  // `staff` only widens READ visibility for people holding listings.review.
  // Public for approved listings; guests get no owner phone (see findOne).
  @Get(':id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(@CurrentUser() user: AuthenticatedUser | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.findOne(user?.userId ?? null, !!user && hasPermission(user, 'listings.review'), id);
  }

  // Owner-only per-listing stats (404 for anyone else).
  @Get(':id/insights')
  @UseGuards(JwtAuthGuard)
  getInsights(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.getInsights(user.userId, hasPermission(user, 'listings.review'), id);
  }

  @Get(':id/similar')
  @UseGuards(OptionalJwtAuthGuard)
  findSimilar(@CurrentUser() user: AuthenticatedUser | undefined, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.findSimilar(user?.userId ?? null, !!user && hasPermission(user, 'listings.review'), id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateListingDto,
  ) {
    return this.listings.update(user, id, dto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @HttpCode(204)
  remove(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.listings.remove(user, id);
  }
}
