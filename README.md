
<image src="https://www.resilienceweb.org.uk/logo.png" height="100" />

Resilience Webs are interactive digital maps of most environmental and social justice related organisations working within and for a place.

Inspiration: [https://www.transitioncambridge.org/thewiki/wiki-uploads/TTEvents.TranNews/megsweb.pdf](https://www.transitioncambridge.org/thewiki/wiki-uploads/TTEvents.TranNews/megsweb.pdf)

Currently online at [https://resilienceweb.org.uk](https://resilienceweb.org.uk)
## Getting started

### Prerequisites

Check these are installed:

- Node.js
  - To select the right runtime check the `.nvmrc` file, alternatively if you have node version manager (nvm) installed simply run the `nvm install` command
- [Docker](https://www.docker.com/)

### Installation

- Clone a local copy of the repository
- Create a `.env` file by copying the `.env.example` file:
```sh
cp .env.example .env
```
- Ask Diner for env var values required for development

- Install the projects dependencies:
```sh
npm install
```
- Build and run a development version of the app:
```sh
npm run dev
```
It will open in your default browser at http://localhost:4000.

### Local database setup

- Ensure you have a valid `.env` file, the example DATABASE_URL environment variable will be used in this process
- Set `RW_TEST_USER_EMAIL` in `.env` to your own email address. This will help the Prisma seed function create a test account for you. The email needs to be valid as authentication works via an OTP code sent to your email.
- To create the local database:
```sh
npm run db:up
```
- To prepare the database with tables:
```sh
npx prisma migrate reset
```
- To view the databases contents:
```sh
npm run db
```

## Usage

See the [knowledge base](https://knowledgebase.resilienceweb.org.uk/) for more information.

Database seeds can be run with:
```sh
npx prisma db seed
```

## Deploying

Netlify deploys `main` to production. The build command in [netlify.toml](netlify.toml) applies pending database migrations first, and if one fails the deploy stops and the previous version stays live. Deploy previews don't run migrations.

- Prisma can't migrate through Supabase's transaction pooler (port 6543). If `DATABASE_URL` uses it, set `MIGRATION_DATABASE_URL` in Netlify to the session pooler (port 5432).
- The previous version keeps running against the migrated database until the build finishes, so migrations have to work with it. To drop or rename a column, first deploy code that no longer uses it, then migrate in a later deploy.

## Contributing

If you'd like to contribute to the project, get in touch at info@resilienceweb.org.uk. We welcome anyone who wants to contribute code, documendation or testing efforts.

If you'd prefer to support the project financially, you can do so at [https://opencollective.com/resilience-web](https://opencollective.com/resilience-web).


## Technical details

I wrote a blog post that goes through technical choices that I made for this project. You can read it here: [https://dinerismail.dev/blog/how-i-built-a-product-that-people-love](https://dinerismail.dev/blog/how-i-built-a-product-that-people-love)


## License

The source code of this project is licensed under the [GNU Affero General Public License v3.0](LICENSE.md) (AGPL-3.0). If you run a modified version of this software as a network service, you must make your modified source code available to its users.

The content on Resilience Web sites (listings, descriptions and other directory data) is licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/) (CC BY-SA 4.0).


## Acknowledgements

Many thanks to [Gitbook](https://www.gitbook.com) for supporting our project by giving us a membership on their brilliant documentation platform.
