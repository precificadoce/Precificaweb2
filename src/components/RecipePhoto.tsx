import { useEffect, useState, type ReactNode } from 'react';
import { getSafeRecipePhotoSrc } from '../lib/recipeImage';

interface RecipePhotoProps {
  photoPath?: string | null;
  alt: string;
  className?: string;
  containerClassName?: string;
  onClick?: () => void;
  children?: ReactNode;
}

export function RecipePhoto({
  photoPath,
  alt,
  className = '',
  containerClassName,
  onClick,
  children,
}: RecipePhotoProps) {
  const safeSrc = getSafeRecipePhotoSrc(photoPath);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [safeSrc]);

  if (!safeSrc || hasError) {
    return null;
  }

  const imgEl = (
    <img
      src={safeSrc}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );

  if (containerClassName || onClick || children) {
    return (
      <div onClick={onClick} className={containerClassName}>
        {imgEl}
        {children}
      </div>
    );
  }

  return imgEl;
}
