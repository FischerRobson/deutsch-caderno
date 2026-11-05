package br.com.deutsch.content;

import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.text.PDFTextStripperByArea;

import java.awt.geom.Rectangle2D;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.stream.Stream;

public final class ExtractPages {

    private static final float SIDEBAR_WIDTH = 122f;
    private static final String REGION = "content";

    private ExtractPages() {
    }

    public static void main(String[] args) throws IOException {
        if (args.length != 2) {
            System.err.println("Usage: ExtractPages <pdf> <output-dir>");
            System.exit(1);
        }
        Path output = Path.of(args[1]);
        Files.createDirectories(output);
        clear(output);
        try (PDDocument document = Loader.loadPDF(new File(args[0]))) {
            int pages = document.getNumberOfPages();
            for (int index = 0; index < pages; index++) {
                String text = extract(document.getPage(index)).replace("\r\n", "\n");
                Files.writeString(output.resolve("p%03d.txt".formatted(index + 1)), text);
            }
            System.out.println("Extracted " + pages + " pages to " + output);
        }
    }

    private static String extract(PDPage page) throws IOException {
        var box = page.getMediaBox();
        var stripper = new PDFTextStripperByArea();
        stripper.setSortByPosition(true);
        stripper.addRegion(REGION, new Rectangle2D.Float(SIDEBAR_WIDTH, 0, box.getWidth() - SIDEBAR_WIDTH, box.getHeight()));
        stripper.extractRegions(page);
        return stripper.getTextForRegion(REGION);
    }

    private static void clear(Path output) throws IOException {
        try (Stream<Path> files = Files.list(output)) {
            for (Path file : files.filter(p -> p.getFileName().toString().matches("p\\d{3}\\.txt")).toList()) {
                Files.delete(file);
            }
        }
    }
}
