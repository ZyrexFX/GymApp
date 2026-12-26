import {
  Circle,
  Ellipse,
  Line,
  Path,
  Polygon,
  Polyline,
  Rect,
  Svg,
  type SvgProps,
} from 'react-native-svg';
import type { ComponentType } from 'react';
import { Platform } from 'react-native';

import { colors } from '@/shared/theme/tokens';
import { iconDefinitions, type IconName, type IconShape, type IconTag } from './icon-data';

const ELEMENTS: Record<IconTag, ComponentType<Record<string, unknown>>> = {
  path: Path,
  rect: Rect,
  circle: Circle,
  line: Line,
  polyline: Polyline,
  polygon: Polygon,
  ellipse: Ellipse,
};

export type { IconName };

export type IconProps = Omit<SvgProps, 'color' | 'fill' | 'stroke'> & {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  fill?: string;
  accessibilityLabel?: string;
};

/**
 * Ikon garis dari folder `icons/` dan aset fitur yang terdaftar.
 * Setiap ikon memakai viewBox dari definisinya dan goresan membulat supaya
 * konsisten dengan set desain. `currentColor` memakai `color` dari akar SVG
 * bila ada (warna aset yang diunggah tidak ditimpa), lalu fallback ke prop.
 */
export function Icon({
  name,
  size = 24,
  color = colors.text,
  strokeWidth,
  fill,
  style,
  accessibilityLabel,
  ...rest
}: IconProps) {
  const definition = iconDefinitions[name];
  const authoredColor = 'color' in definition ? definition.color : undefined;
  const currentColor = authoredColor ?? color;

  function resolveColor(value: string | undefined, fallback: string): string {
    if (!value) return fallback;
    return value === 'currentColor' ? currentColor : value;
  }

  const baseFill = fill ?? resolveColor(definition.fill, 'none');
  const baseStroke = resolveColor(definition.stroke, currentColor);
  const baseStrokeWidth = strokeWidth ?? Number(definition.strokeWidth);

  const a11y = accessibilityLabel
    ? Platform.OS === 'web'
      ? ({ 'aria-label': accessibilityLabel, role: 'img' } as Record<string, unknown>)
      : { accessible: true, accessibilityLabel }
    : null;

  function renderShape(shape: IconShape, index: number) {
    const Element = ELEMENTS[shape.tag];
    const {
      fill: shapeFill,
      stroke: shapeStroke,
      strokeWidth: shapeStrokeWidth,
      strokeLinecap,
      strokeLinejoin,
      strokeMiterlimit,
      ...geometry
    } = shape.props;

    return (
      <Element
        key={`${shape.tag}-${index}`}
        {...geometry}
        fill={resolveColor(shapeFill, baseFill)}
        stroke={resolveColor(shapeStroke, baseStroke)}
        strokeWidth={shapeStrokeWidth ? Number(shapeStrokeWidth) : baseStrokeWidth}
        strokeLinecap={(strokeLinecap as 'round' | 'butt' | 'square' | undefined) ?? 'round'}
        strokeLinejoin={(strokeLinejoin as 'round' | 'bevel' | 'miter' | undefined) ?? 'round'}
        strokeMiterlimit={strokeMiterlimit ? Number(strokeMiterlimit) : undefined}
      />
    );
  }

  return (
    <Svg
      width={size}
      height={size}
      viewBox={definition.viewBox}
      fill={baseFill}
      stroke={baseStroke}
      strokeWidth={baseStrokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      {...a11y}
      {...rest}
    >
      {definition.shapes.map(renderShape)}
    </Svg>
  );
}
