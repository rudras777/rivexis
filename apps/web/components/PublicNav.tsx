import {Brand} from "./Brand";
import {AuthActions} from "./AuthActions";
import {PublicNavigation} from "./PublicNavigation";
import {PublicFeatureSearch} from "./feature-search/FeatureSearch";

export function PublicNav(){
  return <header className="top folioNav">
    <a className="publicSkipLink" href="#main-content" tabIndex={0}>Skip to content</a>
    <Brand/>
    <PublicNavigation/>
    <div className="publicActions"><PublicFeatureSearch/><AuthActions/></div>
  </header>;
}
