"use client";

/** Reduz a foto no próprio aparelho: sobe rápido e cabe no banco. De quebra, sai sem a localização da câmera. */
export async function shrink(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    for (const [width, quality] of [[1280, 0.82], [1080, 0.72], [800, 0.65]]) {
      const scale = Math.min(1, width / img.naturalWidth);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.naturalWidth * scale); canvas.height = Math.round(img.naturalHeight * scale);
      canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, "image/jpeg", quality));
      if (blob && blob.size <= 450_000) return blob;
    }
    throw new Error("grande");
  } catch {
    throw new Error("Não consegui usar essa imagem. Tente uma foto em JPG ou PNG.");
  } finally {
    URL.revokeObjectURL(url);
  }
}
