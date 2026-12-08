"use client";

import { ResourceOptions, useSharedResource } from "@/lib/client-resource";
import {
  CONSULTA_CIRUGIAS_DESTACADAS,
  parseCirugiasDestacadas,
  VACIO_CIRUGIAS,
  type FeaturedSurgeryType,
} from "@/lib/featured-surgeries";

export type { FeaturedSurgeryType };

const ENDPOINT = `${process.env.NEXT_PUBLIC_BACKEND_URL}/api/${CONSULTA_CIRUGIAS_DESTACADAS}`;

export function useGetFeaturedSurgeries(options?: ResourceOptions) {
  const { data, loading, error } = useSharedResource(ENDPOINT, parseCirugiasDestacadas, VACIO_CIRUGIAS, options);
  return { surgeries: data, loading, error };
}
