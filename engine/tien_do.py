"""Doc tien do tu dong tqdm cua FaceFusion."""

import re
from typing import Optional, Tuple

_MAU = re.compile(r'^\s*processing:\s+\d+%\|[^|]*\|\s*(\d+)/(\d+)')


def doc_dong(dong: str) -> Optional[Tuple[int, int]]:
	khop = _MAU.match(dong)
	return (int(khop.group(1)), int(khop.group(2))) if khop else None
