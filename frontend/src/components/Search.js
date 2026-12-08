import {useState} from 'react';
import {useNavigate, useSearchParams} from 'react-router-dom';

export default function Search() {
    const [searchParams] = useSearchParams();
    const [keyword, setKeyword]  = useState(searchParams.get('keyword') || "");
    const navigate = useNavigate();

    const searchHandler = (e) => {
        e.preventDefault();
        const k = keyword.trim();
        navigate(k ? '/search?keyword=' + encodeURIComponent(k) : '/');
    }

    return   <form onSubmit={searchHandler} className="input-group">
                <input
                    type="text"
                    id="search_field"
                    value={keyword}
                    onChange={(e) => setKeyword(e.target.value)}
                    className="form-control"
                    placeholder="Enter Product Name ..."
                />
                <div className="input-group-append">
                    <button type="submit" id="search_btn" className="btn" aria-label="Search">
                    <i className="fa fa-search" aria-hidden="true"></i>
                    </button>
                </div>
            </form>
}
