import React from 'react';
import {
  Utensils,
  Car,
  ShoppingBag,
  Home,
  Zap,
  Gamepad2,
  HeartPulse,
  GraduationCap,
  Smartphone,
  Users,
  PawPrint,
  TrendingUp,
  MoreHorizontal,
  Briefcase,
  Gift,
  Laptop,
  Coins,
  PlusCircle,
  ArrowLeftRight,
  Landmark,
  CreditCard,
  Banknote,
  FolderMinus,
  Sparkles,
} from 'lucide-react';

interface CategoryIconProps {
  iconName: string;
  className?: string;
  color?: string;
  size?: number;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({
  iconName,
  className = 'w-5 h-5',
  color,
  size,
}) => {
  const props = { className, style: color ? { color } : undefined, size };

  switch (iconName) {
    case 'Utensils':
      return <Utensils {...props} />;
    case 'Car':
      return <Car {...props} />;
    case 'ShoppingBag':
      return <ShoppingBag {...props} />;
    case 'Home':
      return <Home {...props} />;
    case 'Zap':
      return <Zap {...props} />;
    case 'Gamepad2':
      return <Gamepad2 {...props} />;
    case 'HeartPulse':
      return <HeartPulse {...props} />;
    case 'GraduationCap':
      return <GraduationCap {...props} />;
    case 'Smartphone':
      return <Smartphone {...props} />;
    case 'Users':
      return <Users {...props} />;
    case 'PawPrint':
      return <PawPrint {...props} />;
    case 'TrendingUp':
      return <TrendingUp {...props} />;
    case 'Briefcase':
      return <Briefcase {...props} />;
    case 'Gift':
      return <Gift {...props} />;
    case 'Laptop':
      return <Laptop {...props} />;
    case 'Coins':
      return <Coins {...props} />;
    case 'PlusCircle':
      return <PlusCircle {...props} />;
    case 'ArrowLeftRight':
      return <ArrowLeftRight {...props} />;
    case 'Landmark':
      return <Landmark {...props} />;
    case 'CreditCard':
      return <CreditCard {...props} />;
    case 'Banknote':
      return <Banknote {...props} />;
    case 'Sparkles':
      return <Sparkles {...props} />;
    default:
      return <MoreHorizontal {...props} />;
  }
};
