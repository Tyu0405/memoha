import { NextRequest, NextResponse } from "next/server";
import sql from "mssql";
import { requireCatalogAdmin } from "../../../../server/auth/require-user.ts";
import { createCatalogPool } from "../../../../server/db/pools.ts";
import {
  adminListSubmissions,
  adminReviewPlace,
  listCatalogPlaces,
  validateMapUrl,
  validatePlaceCategory,
  validatePlacePriceBand,
  validatePlaceAvgPrice,
  mapPublicPlace,
  PlaceServiceError,
} from "../../../../features/places/service.ts";
import { parseRowVersion, formatRowVersion, PlaceImageError } from "../../../../features/places/image.ts";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const searchParams = request.nextUrl.searchParams;
    const scope = (searchParams.get("scope") || "catalog").toLowerCase();

    if (scope === "submissions") {
      const afterId = searchParams.get("afterId") || undefined;
      const limit = Number(searchParams.get("limit")) || 20;
      const result = await adminListSubmissions(admin.userId, { afterId, limit });
      return NextResponse.json(result, { status: 200 });
    }

    // Default scope: catalog (admin view includes inactive items)
    const city = searchParams.get("city") || undefined;
    const category = searchParams.get("category") || undefined;
    const priceBand = searchParams.get("priceBand") || undefined;
    const cursor = searchParams.get("cursor");
    const limit = Number(searchParams.get("limit")) || 20;

    const result = await listCatalogPlaces({
      city,
      category,
      priceBand,
      cursor,
      limit,
      includeInactive: true,
    });
    return NextResponse.json(result, { status: 200 });
  } catch (err: any) {
    if (err.statusCode === 401 || err.statusCode === 403) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Yêu cầu quyền quản trị danh mục (CATALOG_ADMIN)." } }, { status: 403 });
    }
    if (err instanceof PlaceServiceError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    if (err instanceof PlaceImageError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status || 400 });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra." } }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const admin = await requireCatalogAdmin(request.headers);

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: { code: "INVALID_JSON", message: "Payload JSON không hợp lệ." } }, { status: 400 });
    }

    const title = (body.title || "").trim();
    const city = (body.city || "").trim();

    if (!title || !body.category || !city) {
      return NextResponse.json(
        { error: { code: "VALIDATION_FAILED", message: "Tên địa điểm, phân loại và thành phố là bắt buộc." } },
        { status: 400 }
      );
    }

    if (title.length < 1 || title.length > 200) {
      return NextResponse.json(
        { error: { code: "INVALID_TITLE", message: "Tên địa điểm phải từ 1 đến 200 ký tự." } },
        { status: 400 }
      );
    }
    if (city.length < 1 || city.length > 120) {
      return NextResponse.json(
        { error: { code: "INVALID_CITY", message: "Thành phố phải từ 1 đến 120 ký tự." } },
        { status: 400 }
      );
    }

    const category = validatePlaceCategory(body.category);
    const priceBand = validatePlacePriceBand(body.priceBand);
    const avgPriceVnd = validatePlaceAvgPrice(body.avgPriceVnd);

    const pool = createCatalogPool(); await pool.connect();
    const req = pool.request();
    req.input("title", sql.NVarChar(200), title);
    req.input("category", sql.VarChar(16), category);
    req.input("city", sql.NVarChar(120), city);
    req.input("district", sql.NVarChar(120), body.district?.trim() || null);
    req.input("address", sql.NVarChar(500), body.address?.trim() || null);
    req.input("priceBand", sql.VarChar(24), priceBand);
    req.input("avgPriceVnd", sql.BigInt, avgPriceVnd);
    req.input("priceNote", sql.NVarChar(500), body.priceNote?.trim() || null);
    req.input("vibeTags", sql.NVarChar(sql.MAX), JSON.stringify(body.vibeTags || []));
    req.input("tabooTags", sql.NVarChar(sql.MAX), JSON.stringify(body.tabooTags || []));
    req.input("summary", sql.NVarChar(1000), body.summary?.trim() || null);
    req.input("storyMarkdown", sql.NVarChar(sql.MAX), body.storyMarkdown?.trim() || null);
    req.input("dishesToTry", sql.NVarChar(2000), body.dishesToTry?.trim() || null);
    req.input("imageUrl", sql.NVarChar(2048), body.imageUrl?.trim() || null);
    const validatedMapUrl = validateMapUrl(body.mapUrl);
    req.input("mapUrl", sql.NVarChar(2048), validatedMapUrl);
    req.input("bookingUrl", sql.NVarChar(2048), body.bookingUrl?.trim() || null);
    req.input("authorDisplayName", sql.NVarChar(80), body.authorDisplayName?.trim() || "Biên tập Memoha");
    req.input("isFeatured", sql.Bit, body.isFeatured ? 1 : 0);
    req.input("isActive", sql.Bit, body.isActive !== false ? 1 : 0);

    const res = await req.query(`
      INSERT dbo.CatalogPlaces (
        title, category, city, district, address, price_band, avg_price_vnd, price_note,
        vibe_tags, taboo_tags, summary, story_markdown, dishes_to_try, image_url, map_url,
        affiliate_booking_url, author_display_name, is_featured, is_active
      ) OUTPUT INSERTED.*
      VALUES (
        @title, @category, @city, @district, @address, @priceBand, @avgPriceVnd, @priceNote,
        @vibeTags, @tabooTags, @summary, @storyMarkdown, @dishesToTry, @imageUrl, @mapUrl,
        @bookingUrl, @authorDisplayName, @isFeatured, @isActive
      );
    `);

    const row = res.recordset[0];
    return NextResponse.json({
      item: mapPublicPlace(row),
    }, { status: 201 });
  } catch (err: any) {
    if (err.statusCode === 401 || err.statusCode === 403) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Yêu cầu quyền quản trị danh mục (CATALOG_ADMIN)." } }, { status: 403 });
    }
    if (err instanceof PlaceServiceError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    if (err instanceof PlaceImageError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status || 400 });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra." } }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireCatalogAdmin(request.headers);
    const ifMatch = request.headers.get("if-match");
    if (!ifMatch) {
      return NextResponse.json(
        { error: { code: "PRECONDITION_REQUIRED", message: "Yêu cầu header If-Match." } },
        { status: 428 }
      );
    }

    let body: any;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: { code: "INVALID_JSON", message: "Payload JSON không hợp lệ." } }, { status: 400 });
    }

    const action = (body.action || "").toUpperCase();

    if (action === "APPROVE") {
      const result = await adminReviewPlace(admin.userId, body.userPlaceId, ifMatch, "APPROVE");
      return NextResponse.json(result, {
        status: 200,
        headers: { ETag: `"${result.version}"` },
      });
    }

    if (action === "REJECT") {
      if (!body.reason || !body.reason.trim()) {
        return NextResponse.json({ error: { code: "REASON_REQUIRED", message: "Vui lòng nhập lý do từ chối bài viết." } }, { status: 400 });
      }
      const result = await adminReviewPlace(admin.userId, body.userPlaceId, ifMatch, "REJECT", body.reason);
      return NextResponse.json(result, {
        status: 200,
        headers: { ETag: `"${result.version}"` },
      });
    }

    if (action === "UPDATE_CATALOG") {
      const pool = createCatalogPool(); await pool.connect();
      const expectedVersion = parseRowVersion(ifMatch);
      const { placeId, changes } = body;

      if (!changes || typeof changes !== "object") {
        return NextResponse.json({ error: { code: "INVALID_CHANGES", message: "Yêu cầu payload changes." } }, { status: 400 });
      }

      const req = pool.request();
      req.input("placeId", sql.UniqueIdentifier, placeId);
      req.input("expectedVersion", sql.VarBinary(8), expectedVersion);

      const updates: string[] = ["updated_at = SYSUTCDATETIME()"];
      if (changes.title !== undefined) {
        const title = String(changes.title).trim();
        if (title.length < 1 || title.length > 200) {
          throw new PlaceServiceError("INVALID_TITLE", "Tên địa điểm phải từ 1 đến 200 ký tự.", 400);
        }
        req.input("title", sql.NVarChar(200), title);
        updates.push("title = @title");
      }
      if (changes.category !== undefined) {
        const category = validatePlaceCategory(changes.category);
        req.input("category", sql.VarChar(16), category);
        updates.push("category = @category");
      }
      if (changes.city !== undefined) {
        const city = String(changes.city).trim();
        if (city.length < 1 || city.length > 120) {
          throw new PlaceServiceError("INVALID_CITY", "Thành phố phải từ 1 đến 120 ký tự.", 400);
        }
        req.input("city", sql.NVarChar(120), city);
        updates.push("city = @city");
      }
      if (changes.district !== undefined) {
        req.input("district", sql.NVarChar(120), changes.district?.trim() || null);
        updates.push("district = @district");
      }
      if (changes.address !== undefined) {
        req.input("address", sql.NVarChar(500), changes.address?.trim() || null);
        updates.push("address = @address");
      }
      if (changes.priceBand !== undefined) {
        const priceBand = validatePlacePriceBand(changes.priceBand);
        req.input("priceBand", sql.VarChar(24), priceBand);
        updates.push("price_band = @priceBand");
      }
      if (changes.avgPriceVnd !== undefined) {
        const avgPriceVnd = validatePlaceAvgPrice(changes.avgPriceVnd);
        req.input("avgPriceVnd", sql.BigInt, avgPriceVnd);
        updates.push("avg_price_vnd = @avgPriceVnd");
      }
      if (changes.priceNote !== undefined) {
        req.input("priceNote", sql.NVarChar(500), changes.priceNote?.trim() || null);
        updates.push("price_note = @priceNote");
      }
      if (changes.vibeTags !== undefined) {
        req.input("vibeTags", sql.NVarChar(sql.MAX), JSON.stringify(changes.vibeTags || []));
        updates.push("vibe_tags = @vibeTags");
      }
      if (changes.tabooTags !== undefined) {
        req.input("tabooTags", sql.NVarChar(sql.MAX), JSON.stringify(changes.tabooTags || []));
        updates.push("taboo_tags = @tabooTags");
      }
      if (changes.summary !== undefined) {
        req.input("summary", sql.NVarChar(1000), changes.summary?.trim() || null);
        updates.push("summary = @summary");
      }
      if (changes.storyMarkdown !== undefined) {
        req.input("storyMarkdown", sql.NVarChar(sql.MAX), changes.storyMarkdown?.trim() || null);
        updates.push("story_markdown = @storyMarkdown");
      }
      if (changes.dishesToTry !== undefined) {
        req.input("dishesToTry", sql.NVarChar(2000), changes.dishesToTry?.trim() || null);
        updates.push("dishes_to_try = @dishesToTry");
      }
      if (changes.imageUrl !== undefined) {
        req.input("imageUrl", sql.NVarChar(2048), changes.imageUrl?.trim() || null);
        updates.push("image_url = @imageUrl");
      }
      if (changes.mapUrl !== undefined) {
        const validatedMapUrl = validateMapUrl(changes.mapUrl);
        req.input("mapUrl", sql.NVarChar(2048), validatedMapUrl);
        updates.push("map_url = @mapUrl");
      }
      if (changes.bookingUrl !== undefined) {
        req.input("bookingUrl", sql.NVarChar(2048), changes.bookingUrl?.trim() || null);
        updates.push("affiliate_booking_url = @bookingUrl");
      }
      if (changes.isFeatured !== undefined) {
        req.input("isFeatured", sql.Bit, changes.isFeatured ? 1 : 0);
        updates.push("is_featured = @isFeatured");
      }
      if (changes.isActive !== undefined) {
        req.input("isActive", sql.Bit, changes.isActive ? 1 : 0);
        updates.push("is_active = @isActive");
      }

      const res = await req.query(`
        UPDATE dbo.CatalogPlaces
        SET ${updates.join(", ")}
        OUTPUT INSERTED.*
        WHERE place_id = @placeId AND row_version = @expectedVersion;
      `);

      if (!res.recordset || res.recordset.length === 0) {
        return NextResponse.json({ error: { code: "CONCURRENCY_CONFLICT", message: "Bản ghi đã thay đổi trước đó." } }, { status: 412 });
      }

      const row = res.recordset[0];
      const newVersion = formatRowVersion(row.row_version);
      return NextResponse.json({ item: mapPublicPlace(row), version: newVersion }, {
        status: 200,
        headers: { ETag: `"${newVersion}"` },
      });
    }

    return NextResponse.json({ error: { code: "INVALID_ACTION", message: "Hành động không hợp lệ." } }, { status: 400 });
  } catch (err: any) {
    if (err.statusCode === 401 || err.statusCode === 403) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Yêu cầu quyền quản trị danh mục (CATALOG_ADMIN)." } }, { status: 403 });
    }
    if (err instanceof PlaceServiceError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    if (err instanceof PlaceImageError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status || 400 });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra." } }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await requireCatalogAdmin(request.headers);
    const id = request.nextUrl.searchParams.get("id");
    const ifMatch = request.headers.get("if-match");

    if (!id || !ifMatch) {
      return NextResponse.json({ error: { code: "BAD_REQUEST", message: "Yêu cầu id và header If-Match." } }, { status: 400 });
    }

    const expectedVersion = parseRowVersion(ifMatch);
    const pool = createCatalogPool(); await pool.connect();

    // Check if linked to source user place
    const checkRes = await pool.request().input("id", sql.UniqueIdentifier, id).query(`
      SELECT source_user_place_id FROM dbo.CatalogPlaces WHERE place_id = @id;
    `);

    if (checkRes.recordset && checkRes.recordset[0]?.source_user_place_id) {
      return NextResponse.json(
        { error: { code: "LINKED_PLACE_CONFLICT", message: "Địa điểm này liên kết với bài chia sẻ của người dùng. Vui lòng sử dụng quy trình xét duyệt/rút bài." } },
        { status: 409 }
      );
    }

    const delReq = pool.request();
    delReq.input("id", sql.UniqueIdentifier, id);
    delReq.input("expectedVersion", sql.VarBinary(8), expectedVersion);

    const delRes = await delReq.query(`
      DELETE FROM dbo.CatalogPlaces
      WHERE place_id = @id AND row_version = @expectedVersion;
    `);

    if (delRes.rowsAffected[0] === 0) {
      return NextResponse.json({ error: { code: "CONCURRENCY_CONFLICT", message: "Bản ghi đã thay đổi hoặc không tồn tại." } }, { status: 412 });
    }

    return new NextResponse(null, { status: 204 });
  } catch (err: any) {
    if (err.statusCode === 401 || err.statusCode === 403) {
      return NextResponse.json({ error: { code: "FORBIDDEN", message: "Yêu cầu quyền quản trị danh mục (CATALOG_ADMIN)." } }, { status: 403 });
    }
    if (err instanceof PlaceServiceError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status });
    }
    if (err instanceof PlaceImageError) {
      return NextResponse.json({ error: { code: err.code, message: err.message } }, { status: err.status || 400 });
    }
    return NextResponse.json({ error: { code: "INTERNAL_ERROR", message: "Đã có lỗi xảy ra." } }, { status: 500 });
  }
}
