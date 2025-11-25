import { Html, Head, Main, NextScript } from "next/document";

const siteName = "SuiScope";
const siteDescription =
  "SuiScope gives you a human-friendly breakdown of any Sui transaction digest.";

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta name="theme-color" content="#050816" />
        <meta name="description" content={siteDescription} />
        <meta property="og:site_name" content={siteName} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
