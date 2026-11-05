import { NextResponse } from "next/server";
import { requireUser } from "../../../server/auth/require-user.ts";
import {
  listGroupsService,
  createGroupService,
} from "../../../features/relationships/service.ts";

export async function GET(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const items = await listGroupsService(actor.userId);
    return NextResponse.json({ items });
  } catch (err: any) {
    const status = err.statusCode || (err.message?.includes("đăng nhập") ? 401 : 500);
    return NextResponse.json({ message: err.message || "Lỗi lấy danh sách nhóm." }, { status });
  }
}

export async function POST(request: Request) {
  try {
    const actor = await requireUser(request.headers);
    const body = await request.json();
    const name = body?.name;
    const group = await createGroupService(actor.userId, name);
    return NextResponse.json(group, { status: 201 });
  } catch (err: any) {
    if (
      err.number === 2627 ||
      err.number === 2601 ||
      err.message?.includes("UQ_RelationshipGroups_User_Name")
    ) {
      return NextResponse.json(
        {
          message: "Tên nhóm đã tồn tại.",
          code: "GROUP_NAME_EXISTS",
        },
        { status: 409 }
      );
    }
    const status = err.statusCode || 400;
    const responseBody: { message: string; code?: string } = {
      message: err.message || "Dữ liệu không hợp lệ.",
    };
    if (err.code) responseBody.code = err.code;
    return NextResponse.json(responseBody, { status });
  }
}
