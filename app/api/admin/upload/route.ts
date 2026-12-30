import { NextResponse } from "next/server";
import { promises as fs } from "node:fs";
import path from "node:path";
import { verifyAdminRequest } from "@/lib/auth";
import { isCloudinaryConfigured, uploadImageToCloudinary } from "@/lib/cloudinary";
import { slugify } from "@/lib/blog-types";

const MAX_FILE_SIZE_BYTES = 4.5 * 1024 * 1024; // 4.5 MB

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
  "image/svg+xml": "svg",
  "image/avif": "avif",
};

export async function POST(request: Request) {
  const session = await verifyAdminRequest(request);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File size exceeds the 4.5 MB limit." },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME_TO_EXT[file.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Invalid file type. Allowed: JPG, PNG, WebP, GIF, SVG, AVIF." },
        { status: 400 }
      );
    }

    const rawName = file.name.replace(/\.[^.]+$/, "");
    const cleanBase = slugify(rawName) || "blog-image";
    const publicId = `${cleanBase}-${Date.now()}`;
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (isCloudinaryConfigured()) {
      const uploaded = await uploadImageToCloudinary(buffer, publicId);
      return NextResponse.json({
        url: uploaded.url,
        publicId: uploaded.publicId,
        storage: "cloudinary",
      });
    }

    // Local development fallback when Cloudinary env vars are not configured
    const uploadDir = path.join(process.cwd(), "public", "uploads", "blog");
    await fs.mkdir(uploadDir, { recursive: true });
    const fileName = `${publicId}.${ext}`;
    await fs.writeFile(path.join(uploadDir, fileName), buffer);

    return NextResponse.json({
      url: `/uploads/blog/${fileName}`,
      publicId,
      storage: "local",
    });
  } catch (error) {
    console.error("Image upload error:", error);
    return NextResponse.json(
      { error: "Failed to upload image." },
      { status: 500 }
    );
  }
}
