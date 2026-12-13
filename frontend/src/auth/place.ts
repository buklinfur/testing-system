/** Where the user is: the part of a location the auth code looks at (window.location and the router's both fit). */
export interface Place {
  pathname: string;
  search: string;
  hash: string;
}
