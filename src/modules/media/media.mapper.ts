export const toMediaResponse = (media: {
  id: string;
  type: "IMAGE" | "VIDEO";
  url: string;
  altText: string | null;
  sortOrder: number;
}) => ({
  id: media.id,
  type: media.type,
  url: media.url,
  altText: media.altText,
  sortOrder: media.sortOrder,
  isPrimary: media.type === "IMAGE" && media.sortOrder === 0,
});
