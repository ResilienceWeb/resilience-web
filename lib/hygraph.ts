import { GraphQLClient } from 'graphql-request'

/**
 * Shared Hygraph (GraphCMS) GraphQL client.
 *
 * A single client instance is reused across all callers instead of
 * instantiating a new `GraphQLClient` per request. This keeps request
 * configuration in one place and avoids redundant client setup.
 */
let client: GraphQLClient | null = null

export function getHygraphClient(): GraphQLClient {
  if (!client) {
    const url = process.env.HYGRAPH_URL
    if (!url) {
      throw new Error('HYGRAPH_URL is not set')
    }
    client = new GraphQLClient(url)
  }

  return client
}
