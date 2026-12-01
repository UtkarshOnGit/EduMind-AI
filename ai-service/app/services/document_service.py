import os
import re
import tempfile
import logging
import httpx
from typing import List, Dict, Any, Optional
from app.core.config import settings

logger = logging.getLogger("ai_service.document")

class DocumentService:
    """
    Handles downloading, parsing, and text extraction from course documents (PDFs and PPTs/PPTXs).
    """

    @staticmethod
    async def download_document(file_url: str, file_type: str) -> str:
        """
        Streams document file from Cloudinary/URL directly into a temporary file.
        Returns the local temp file path.
        """
        ext = f".{file_type.lower().replace('.', '')}"
        fd, output_path = tempfile.mkstemp(suffix=ext, prefix="edumind_doc_")
        os.close(fd)

        logger.info(f"Downloading course document from: {file_url} to {output_path}")

        download_success = False
        last_status = None

        # Attempt direct streaming download
        try:
            async with httpx.AsyncClient(timeout=90.0, follow_redirects=True) as client:
                async with client.stream("GET", file_url) as response:
                    if response.status_code == 200:
                        with open(output_path, "wb") as f:
                            async for chunk in response.aiter_bytes(chunk_size=1024 * 64):
                                f.write(chunk)
                        download_success = True
                    else:
                        last_status = response.status_code
                        logger.warning(f"Direct document download returned HTTP {last_status} for {file_url}")
        except Exception as e:
            logger.warning(f"Direct document stream error for {file_url}: {e}")

        # If direct download failed (e.g. 401 on Cloudinary raw delivery), generate signed private download URL
        if not download_success:
            if "cloudinary.com" in file_url and settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET:
                try:
                    import cloudinary
                    import cloudinary.utils

                    cloudinary.config(
                        cloud_name=settings.CLOUDINARY_CLOUD_NAME,
                        api_key=settings.CLOUDINARY_API_KEY,
                        api_secret=settings.CLOUDINARY_API_SECRET,
                        secure=True
                    )

                    clean_url = file_url.split("?")[0]
                    match = re.search(r"/upload/(?:v\d+/)?(.+)$", clean_url)
                    if match:
                        public_id = match.group(1)
                        fmt = file_type.lower().replace(".", "")
                        signed_url = cloudinary.utils.private_download_url(
                            public_id,
                            fmt,
                            resource_type="raw",
                            type="upload"
                        )
                        logger.info(f"Retrying download with Cloudinary signed download URL for {public_id}...")
                        async with httpx.AsyncClient(timeout=90.0, follow_redirects=True) as client:
                            async with client.stream("GET", signed_url) as response:
                                if response.status_code == 200:
                                    with open(output_path, "wb") as f:
                                        async for chunk in response.aiter_bytes(chunk_size=1024 * 64):
                                            f.write(chunk)
                                    download_success = True
                                    logger.info(f"Cloudinary signed download succeeded for {public_id}")
                                else:
                                    last_status = response.status_code
                                    logger.error(f"Cloudinary signed download failed with status {last_status}")
                except Exception as sign_err:
                    logger.error(f"Cloudinary signed download error: {sign_err}")

        if not download_success:
            raise RuntimeError(
                f"Failed to fetch document. Status code: {last_status}, URL: {file_url}"
            )

        file_size_kb = os.path.getsize(output_path) / 1024
        logger.info(f"Document downloaded successfully ({file_size_kb:.2f} KB): {output_path}")
        return output_path

    @staticmethod
    def extract_pdf(file_path: str) -> List[Dict[str, Any]]:
        """
        Extracts text from PDF page by page using pypdf.
        Returns list of {"page": int, "text": str}.
        """
        import pypdf

        pages_data = []
        reader = pypdf.PdfReader(file_path)
        total_pages = len(reader.pages)
        logger.info(f"Parsing PDF document ({total_pages} pages)...")

        for idx, page in enumerate(reader.pages):
            try:
                page_text = page.extract_text() or ""
                page_text = page_text.strip()
                if page_text:
                    pages_data.append({
                        "page": idx + 1,
                        "text": page_text
                    })
            except Exception as e:
                logger.warning(f"Error extracting text from PDF page {idx + 1}: {e}")

        logger.info(f"Extracted text from {len(pages_data)} of {total_pages} PDF pages.")
        return pages_data

    @staticmethod
    def extract_pptx(file_path: str) -> List[Dict[str, Any]]:
        """
        Extracts text from PowerPoint presentation slide by slide using python-pptx.
        Returns list of {"page": int, "text": str}.
        """
        from pptx import Presentation

        slides_data = []
        prs = Presentation(file_path)
        total_slides = len(prs.slides)
        logger.info(f"Parsing PowerPoint presentation ({total_slides} slides)...")

        for idx, slide in enumerate(prs.slides):
            try:
                snippets = []
                for shape in slide.shapes:
                    if shape.has_text_frame:
                        for p in shape.text_frame.paragraphs:
                            t = p.text.strip()
                            if t:
                                snippets.append(t)
                    if shape.has_table:
                        for row in shape.table.rows:
                            row_texts = [cell.text.strip() for cell in row.cells if cell.text.strip()]
                            if row_texts:
                                snippets.append(" | ".join(row_texts))

                combined_slide_text = "\n".join(snippets).strip()
                if combined_slide_text:
                    slides_data.append({
                        "page": idx + 1,
                        "text": combined_slide_text
                    })
            except Exception as e:
                logger.warning(f"Error extracting text from slide {idx + 1}: {e}")

        logger.info(f"Extracted text from {len(slides_data)} of {total_slides} slides.")
        return slides_data

    def extract_document(self, file_path: str, file_type: str) -> List[Dict[str, Any]]:
        """
        Dispatcher that selects extraction strategy based on file type.
        """
        normalized_type = file_type.lower().replace(".", "")
        if normalized_type == "pdf":
            return self.extract_pdf(file_path)
        elif normalized_type in ["ppt", "pptx"]:
            return self.extract_pptx(file_path)
        else:
            raise ValueError(f"Unsupported document format: '{file_type}'. Supported: pdf, ppt, pptx")

document_service = DocumentService()

