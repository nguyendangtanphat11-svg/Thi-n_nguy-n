export function volunteerProductionEnabled(): boolean {
  return process.env.NODE_ENV === 'production' &&
    process.env.VOLUNTEER_MANAGEMENT_ENABLED === 'true' &&
    process.env.PROD_VOLUNTEER_ENABLED === 'true' &&
    process.env.PROD_COMMUNITY_READ_ENABLED === 'true';
}
