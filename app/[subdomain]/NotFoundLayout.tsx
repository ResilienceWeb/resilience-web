'use client'

import dynamic from 'next/dynamic'

// A not-found boundary's client code is downloaded with every page beneath it,
// in case one of them 404s. Web pages have their own header and footer, so
// lazy loading the site layout keeps its Nav, Footer and signup form off them.
const NotFoundLayout = dynamic(() => import('@components/layout'))

export default NotFoundLayout
