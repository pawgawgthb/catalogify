import { Type, FileCode2, Image, Leaf } from 'lucide-react';
import type { FieldType } from '../../../domain/model';
export const fieldIcons = {
  heading: Type,
  text: FileCode2,
  images: Image,
  icons: Leaf,
} satisfies Record<FieldType, typeof Type>;
