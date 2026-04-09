import React from 'react';
import * as Icons from 'lucide-react';
import { LucideProps } from 'lucide-react';

interface CategoryIconProps extends LucideProps {
  name: string;
  fallback?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ name, fallback = 'Package', ...props }) => {
  // Convert kebab-case or snake_case to PascalCase for Lucide
  const pascalName = name
    .split(/[-_]/)
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

  const IconComponent = (Icons as any)[pascalName] || (Icons as any)[fallback];

  if (!IconComponent) {
    return <Icons.Package {...props} />;
  }

  return <IconComponent {...props} />;
};
