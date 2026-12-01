import { Banner } from '@astryxdesign/core';

interface AlertBannerProps {
  variant: 'error' | 'success' | 'info';
  message: string;
}

/** Wrapper reutilizable sobre Astryx `Banner` para feedback de formularios. */
export function AlertBanner({ variant, message }: AlertBannerProps) {
  return <Banner status={variant} title={message} role="alert" />;
}
