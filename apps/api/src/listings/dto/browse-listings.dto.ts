import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min } from 'class-validator';

export class BrowseListingsDto {
  @IsOptional()
  @IsString()
  city?: string;

  // Free-text search over title / locality / description / nearby institutions. Property
  // types, locality spellings and amenities in the text are understood (search-terms.ts).
  @IsOptional()
  @IsString()
  @MaxLength(80)
  q?: string;

  // Area filter behind the "Popular areas" chips (case-insensitive contains, so
  // "jalukbari" also matches "Jalukbari Road"; known spellings are equivalent).
  @IsOptional()
  @IsString()
  @MaxLength(100)
  locality?: string;

  @IsOptional()
  @IsIn(['room', 'flat', 'pg'])
  propertyType?: 'room' | 'flat' | 'pg';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  rentMin?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  rentMax?: number;

  // Comma-separated amenity keys, all required present-and-true (AND semantics) —
  // e.g. ?amenities=wifi,parking
  @IsOptional()
  @IsString()
  amenities?: string;

  // Comma-separated institutions.id values (OR semantics — "near any of these").
  @IsOptional()
  @IsString()
  institutionIds?: string;

  // Free on or before this date (YYYY-MM-DD). Homes with no date given don't match.
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString()
  availableBy?: string;

  // PG details. Any of these limits the results to PGs that state it.
  // Comma-separated, OR semantics — e.g. ?pgSharing=single,double
  @IsOptional()
  @Matches(/^(single|double|triple)(,(single|double|triple))*$/)
  pgSharing?: string;

  @IsOptional()
  @IsIn(['true'])
  pgFood?: 'true';

  @IsOptional()
  @IsIn(['attached', 'shared'])
  pgBathroom?: 'attached' | 'shared';

  // At least one bed free.
  @IsOptional()
  @IsIn(['true'])
  pgBeds?: 'true';

  @IsOptional()
  @IsIn(['newest', 'price_asc', 'price_desc'])
  sort?: 'newest' | 'price_asc' | 'price_desc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;

  // Opaque: the previous page's last listing id. Root CLAUDE.md §14.3/§14.4 — cursor
  // pagination from day one, never OFFSET.
  @IsOptional()
  @IsString()
  cursor?: string;
}
