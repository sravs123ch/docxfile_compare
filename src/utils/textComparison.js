import { diffChars, diffWordsWithSpace, diffArrays, diffSentences } from "diff";
import { diff_match_patch } from 'diff-match-patch';

export const compareDocuments = (leftText, rightText) => {
  const diffs = diffChars(leftText, rightText);
  const leftDiffs = [];
  const rightDiffs = [];
  let summary = { additions: 0, deletions: 0, changes: 0 };

  diffs.forEach((diff) => {
    if (diff.added) {
      rightDiffs.push({ type: "insert", content: diff.value });
      summary.additions++;
    } else if (diff.removed) {
      leftDiffs.push({ type: "delete", content: diff.value });
      summary.deletions++;
    } else {
      leftDiffs.push({ type: "equal", content: diff.value });
      rightDiffs.push({ type: "equal", content: diff.value });
    }
  });

  summary.changes = summary.additions + summary.deletions;
  return { leftDiffs, rightDiffs, summary };
};

export const compareHtmlDocuments = (leftHtml, rightHtml) => {
  return new Promise((resolve) => {
    setTimeout(() => {
      try {
        console.log('Starting comprehensive document comparison...');
        
        const leftText = extractPlainText(leftHtml);
        const rightText = extractPlainText(rightHtml);

        if (leftText.trim() === rightText.trim()) {
          console.log('Documents are identical');
          resolve({
            leftDiffs: [{ type: "equal", content: leftHtml }],
            rightDiffs: [{ type: "equal", content: rightHtml }],
            summary: { additions: 0, deletions: 0, changes: 0 },
            detailed: { lines: [], tables: [], images: [] }
          });
          return;
        }

        console.log('Documents differ, performing comprehensive comparison...');
        const result = performComprehensiveComparison(leftHtml, rightHtml);
        console.log('Comprehensive comparison completed');
        resolve(result);
        
      } catch (error) {
        console.error("Error during document comparison:", error);
        resolve({
          leftDiffs: [{ type: "equal", content: leftHtml }],
          rightDiffs: [{ type: "equal", content: rightHtml }],
          summary: { additions: 0, deletions: 0, changes: 0 },
          detailed: { lines: [], tables: [], images: [] },
        });
      }
    }, 10);
  });
};

// Comprehensive comparison with line-by-line, tables, images, and content analysis
const performComprehensiveComparison = (leftHtml, rightHtml) => {
  const leftDiv = htmlToDiv(leftHtml);
  const rightDiv = htmlToDiv(rightHtml);

  // Extract all document elements for comprehensive comparison
  const leftElements = extractAllDocumentElements(leftDiv);
  const rightElements = extractAllDocumentElements(rightDiv);

  console.log(`Analyzing ${leftElements.length} vs ${rightElements.length} elements`);

  // Perform comprehensive element-by-element comparison
  const comparisonResult = performElementComparison(leftElements, rightElements);

  // Apply the processed content back to the divs
  applyComprehensiveChangesToDiv(leftDiv, comparisonResult.leftProcessed);
  applyComprehensiveChangesToDiv(rightDiv, comparisonResult.rightProcessed);

  // Generate detailed report with line, table, and image analysis
  const detailed = generateComprehensiveDetailedReport(
    comparisonResult.leftProcessed, 
    comparisonResult.rightProcessed,
    comparisonResult.tableChanges,
    comparisonResult.imageChanges
  );

  return {
    leftDiffs: [{ type: "equal", content: leftDiv.innerHTML }],
    rightDiffs: [{ type: "equal", content: rightDiv.innerHTML }],
    summary: comparisonResult.summary,
    detailed
  };
};

// Extract all document elements including text, tables, images, lists, etc.
const extractAllDocumentElements = (container) => {
  const elements = [];
  let elementIndex = 0;

  const processNode = (node, parentType = null) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (text) {
        elements.push({
          type: 'text',
          content: text,
          html: escapeHtml(text),
          node: node,
          index: elementIndex++,
          parentType
        });
      }
      return;
    }

    if (node.nodeType !== Node.ELEMENT_NODE) return;

    const tagName = node.tagName.toLowerCase();
    const text = (node.textContent || '').trim();

    switch (tagName) {
      case 'p':
      case 'h1':
      case 'h2':
      case 'h3':
      case 'h4':
      case 'h5':
      case 'h6':
        if (!node.querySelector('table, img, ul, ol')) {
          elements.push({
            type: 'paragraph',
            tagName,
            content: text,
            html: node.innerHTML,
            node: node,
            index: elementIndex++,
            isEmpty: !text
          });
        } else {
          // Process children if contains complex elements
          Array.from(node.childNodes).forEach(child => processNode(child, tagName));
        }
        break;

      case 'table':
        const tableData = extractTableData(node);
        elements.push({
          type: 'table',
          content: text,
          html: node.outerHTML,
          node: node,
          index: elementIndex++,
          tableData,
          rows: tableData.length,
          cols: tableData[0]?.length || 0
        });
        break;

      case 'img':
        elements.push({
          type: 'image',
          content: node.alt || 'Image',
          html: node.outerHTML,
          node: node,
          index: elementIndex++,
          src: node.src,
          alt: node.alt,
          width: node.width,
          height: node.height
        });
        break;

      case 'ul':
      case 'ol':
        const listItems = Array.from(node.querySelectorAll('li')).map(li => li.textContent?.trim() || '');
        elements.push({
          type: 'list',
          tagName,
          content: text,
          html: node.innerHTML,
          node: node,
          index: elementIndex++,
          items: listItems,
          itemCount: listItems.length
        });
        break;

      case 'li':
        if (!parentType) {
          elements.push({
            type: 'listItem',
            content: text,
            html: node.innerHTML,
            node: node,
            index: elementIndex++
          });
        }
        break;

      case 'div':
        // Only process divs that don't contain other block elements
        if (!node.querySelector('p, h1, h2, h3, h4, h5, h6, table, img, ul, ol')) {
          if (text) {
            elements.push({
              type: 'div',
              content: text,
              html: node.innerHTML,
              node: node,
              index: elementIndex++
            });
          }
        } else {
          // Process children
          Array.from(node.childNodes).forEach(child => processNode(child, tagName));
        }
        break;

      default:
        // Process children for other elements
        Array.from(node.childNodes).forEach(child => processNode(child, tagName));
        break;
    }
  };

  Array.from(container.childNodes).forEach(child => processNode(child));
  return elements;
};

// Extract table data for detailed comparison
const extractTableData = (tableNode) => {
  const rows = [];
  const tableRows = tableNode.querySelectorAll('tr');
  
  tableRows.forEach(tr => {
    const cells = [];
    const tableCells = tr.querySelectorAll('td, th');
    
    tableCells.forEach(cell => {
      cells.push({
        content: (cell.textContent || '').trim(),
        html: cell.innerHTML,
        tagName: cell.tagName.toLowerCase(),
        colspan: parseInt(cell.getAttribute('colspan')) || 1,
        rowspan: parseInt(cell.getAttribute('rowspan')) || 1
      });
    });
    
    if (cells.length > 0) {
      rows.push(cells);
    }
  });
  
  return rows;
};

// Perform comprehensive element-by-element comparison
const performElementComparison = (leftElements, rightElements) => {
  const leftProcessed = [];
  const rightProcessed = [];
  const tableChanges = [];
  const imageChanges = [];
  let additions = 0, deletions = 0, modifications = 0;

  // Create alignment matrix for optimal matching
  const alignment = createElementAlignment(leftElements, rightElements);
  
  alignment.forEach(({ leftIndex, rightIndex, similarity, changeType }) => {
    const leftElement = leftIndex !== null ? leftElements[leftIndex] : null;
    const rightElement = rightIndex !== null ? rightElements[rightIndex] : null;

    if (changeType === 'match') {
      // Elements match - check for content differences
      if (leftElement.type === 'table' && rightElement.type === 'table') {
        const tableComparison = compareTableElements(leftElement, rightElement);
        leftProcessed.push({ ...leftElement, highlight: tableComparison.hasChanges ? 'modified' : 'none', tableComparison });
        rightProcessed.push({ ...rightElement, highlight: tableComparison.hasChanges ? 'modified' : 'none', tableComparison });
        
        if (tableComparison.hasChanges) {
          tableChanges.push(...tableComparison.changes);
          modifications++;
        }
      } else if (leftElement.type === 'image' && rightElement.type === 'image') {
        const imageComparison = compareImageElements(leftElement, rightElement);
        leftProcessed.push({ ...leftElement, highlight: imageComparison.hasChanges ? 'modified' : 'none' });
        rightProcessed.push({ ...rightElement, highlight: imageComparison.hasChanges ? 'modified' : 'none' });
        
        if (imageComparison.hasChanges) {
          imageChanges.push(imageComparison);
          modifications++;
        }
      } else {
        // Text content comparison
        if (areTextsEqual(leftElement.content, rightElement.content)) {
          leftProcessed.push({ ...leftElement, highlight: 'none' });
          rightProcessed.push({ ...rightElement, highlight: 'none' });
        } else {
          const { leftHighlighted, rightHighlighted } = performWordLevelDiff(leftElement.html, rightElement.html);
          leftProcessed.push({ ...leftElement, highlight: 'modified', processedHtml: leftHighlighted });
          rightProcessed.push({ ...rightElement, highlight: 'modified', processedHtml: rightHighlighted });
          modifications++;
        }
      }
    } else if (changeType === 'addition') {
      // Element added in right document
      rightProcessed.push({ ...rightElement, highlight: 'added' });
      leftProcessed.push(createPlaceholderElement(rightElement, 'added'));
      additions++;
    } else if (changeType === 'deletion') {
      // Element removed from left document
      leftProcessed.push({ ...leftElement, highlight: 'removed' });
      rightProcessed.push(createPlaceholderElement(leftElement, 'removed'));
      deletions++;
    }
  });

  return {
    leftProcessed,
    rightProcessed,
    tableChanges,
    imageChanges,
    summary: { 
      additions, 
      deletions, 
      modifications,
      changes: additions + deletions + modifications 
    }
  };
};

// Create optimal alignment between elements from both documents
const createElementAlignment = (leftElements, rightElements) => {
  const alignment = [];
  const usedLeft = new Set();
  const usedRight = new Set();

  // First pass: find exact matches
  leftElements.forEach((leftEl, leftIndex) => {
    rightElements.forEach((rightEl, rightIndex) => {
      if (usedLeft.has(leftIndex) || usedRight.has(rightIndex)) return;
      
      if (areElementsExactMatch(leftEl, rightEl)) {
        alignment.push({ leftIndex, rightIndex, similarity: 1.0, changeType: 'match' });
        usedLeft.add(leftIndex);
        usedRight.add(rightIndex);
      }
    });
  });

  // Second pass: find similar matches
  leftElements.forEach((leftEl, leftIndex) => {
    if (usedLeft.has(leftIndex)) return;
    
    let bestMatch = null;
    let bestSimilarity = 0;

    rightElements.forEach((rightEl, rightIndex) => {
      if (usedRight.has(rightIndex)) return;
      
      const similarity = calculateElementSimilarity(leftEl, rightEl);
      if (similarity > bestSimilarity && similarity > 0.3) {
        bestMatch = { rightIndex, similarity };
        bestSimilarity = similarity;
      }
    });

    if (bestMatch) {
      alignment.push({ 
        leftIndex, 
        rightIndex: bestMatch.rightIndex, 
        similarity: bestMatch.similarity, 
        changeType: 'match' 
      });
      usedLeft.add(leftIndex);
      usedRight.add(bestMatch.rightIndex);
    }
  });

  // Third pass: mark unmatched elements
  leftElements.forEach((leftEl, leftIndex) => {
    if (!usedLeft.has(leftIndex)) {
      alignment.push({ leftIndex, rightIndex: null, similarity: 0, changeType: 'deletion' });
    }
  });

  rightElements.forEach((rightEl, rightIndex) => {
    if (!usedRight.has(rightIndex)) {
      alignment.push({ leftIndex: null, rightIndex, similarity: 0, changeType: 'addition' });
    }
  });

  // Sort by position to maintain document order
  return alignment.sort((a, b) => {
    const aPos = a.leftIndex !== null ? a.leftIndex : (a.rightIndex + 1000);
    const bPos = b.leftIndex !== null ? b.leftIndex : (b.rightIndex + 1000);
    return aPos - bPos;
  });
};

// Check if two elements are exact matches
const areElementsExactMatch = (leftEl, rightEl) => {
  if (leftEl.type !== rightEl.type) return false;
  
  switch (leftEl.type) {
    case 'table':
      return compareTableStructure(leftEl.tableData, rightEl.tableData) === 1.0;
    case 'image':
      return leftEl.src === rightEl.src && leftEl.alt === rightEl.alt;
    case 'list':
      return JSON.stringify(leftEl.items) === JSON.stringify(rightEl.items);
    default:
      return areTextsEqual(leftEl.content, rightEl.content);
  }
};

// Calculate similarity between two elements
const calculateElementSimilarity = (leftEl, rightEl) => {
  if (leftEl.type !== rightEl.type) return 0;
  
  switch (leftEl.type) {
    case 'table':
      return compareTableStructure(leftEl.tableData, rightEl.tableData);
    case 'image':
      let imageSimilarity = 0;
      if (leftEl.src === rightEl.src) imageSimilarity += 0.7;
      if (leftEl.alt === rightEl.alt) imageSimilarity += 0.3;
      return imageSimilarity;
    case 'list':
      return calculateListSimilarity(leftEl.items, rightEl.items);
    default:
      return getTextSimilarity(leftEl.content, rightEl.content);
  }
};

// Compare table structures and content
const compareTableElements = (leftTable, rightTable) => {
  const leftData = leftTable.tableData;
  const rightData = rightTable.tableData;
  const changes = [];
  let hasChanges = false;

  const maxRows = Math.max(leftData.length, rightData.length);
  const maxCols = Math.max(
    Math.max(...leftData.map(row => row.length)),
    Math.max(...rightData.map(row => row.length))
  );

  for (let row = 0; row < maxRows; row++) {
    const leftRow = leftData[row];
    const rightRow = rightData[row];

    if (!leftRow && rightRow) {
      // Row added
      changes.push({
        type: 'row',
        status: 'ADDED',
        row: row + 1,
        content: rightRow.map(cell => cell.content).join(' | ')
      });
      hasChanges = true;
    } else if (leftRow && !rightRow) {
      // Row removed
      changes.push({
        type: 'row',
        status: 'REMOVED',
        row: row + 1,
        content: leftRow.map(cell => cell.content).join(' | ')
      });
      hasChanges = true;
    } else if (leftRow && rightRow) {
      // Compare cells in row
      for (let col = 0; col < maxCols; col++) {
        const leftCell = leftRow[col];
        const rightCell = rightRow[col];

        if (!leftCell && rightCell) {
          changes.push({
            type: 'cell',
            status: 'ADDED',
            row: row + 1,
            col: col + 1,
            content: rightCell.content,
            diffHtml: `<span class="git-inline-added">${escapeHtml(rightCell.content)}</span>`
          });
          hasChanges = true;
        } else if (leftCell && !rightCell) {
          changes.push({
            type: 'cell',
            status: 'REMOVED',
            row: row + 1,
            col: col + 1,
            content: leftCell.content,
            diffHtml: `<span class="git-inline-removed">${escapeHtml(leftCell.content)}</span>`
          });
          hasChanges = true;
        } else if (leftCell && rightCell && !areTextsEqual(leftCell.content, rightCell.content)) {
          const diffHtml = createInlineDiff(leftCell.content, rightCell.content);
          changes.push({
            type: 'cell',
            status: 'MODIFIED',
            row: row + 1,
            col: col + 1,
            content: `${leftCell.content} → ${rightCell.content}`,
            diffHtml
          });
          hasChanges = true;
        }
      }
    }
  }

  return { hasChanges, changes };
};

// Compare image elements
const compareImageElements = (leftImage, rightImage) => {
  const changes = [];
  let hasChanges = false;

  if (leftImage.src !== rightImage.src) {
    changes.push('Source URL changed');
    hasChanges = true;
  }

  if (leftImage.alt !== rightImage.alt) {
    changes.push('Alt text changed');
    hasChanges = true;
  }

  if (leftImage.width !== rightImage.width || leftImage.height !== rightImage.height) {
    changes.push('Dimensions changed');
    hasChanges = true;
  }

  return {
    hasChanges,
    changes,
    status: hasChanges ? 'MODIFIED' : 'UNCHANGED',
    index: leftImage.index
  };
};

// Calculate similarity between two lists
const calculateListSimilarity = (leftItems, rightItems) => {
  if (leftItems.length === 0 && rightItems.length === 0) return 1.0;
  if (leftItems.length === 0 || rightItems.length === 0) return 0;

  const diffs = diffArrays(leftItems, rightItems);
  let totalLength = Math.max(leftItems.length, rightItems.length);
  let unchangedLength = 0;

  diffs.forEach(diff => {
    if (!diff.added && !diff.removed) {
      unchangedLength += diff.value.length;
    }
  });

  return totalLength > 0 ? unchangedLength / totalLength : 0;
};

// Compare table structure and content
const compareTableStructure = (leftData, rightData) => {
  if (!leftData || !rightData) return 0;
  if (leftData.length === 0 && rightData.length === 0) return 1.0;
  if (leftData.length === 0 || rightData.length === 0) return 0;

  let totalCells = 0;
  let matchingCells = 0;

  const maxRows = Math.max(leftData.length, rightData.length);
  
  for (let row = 0; row < maxRows; row++) {
    const leftRow = leftData[row] || [];
    const rightRow = rightData[row] || [];
    const maxCols = Math.max(leftRow.length, rightRow.length);
    
    for (let col = 0; col < maxCols; col++) {
      totalCells++;
      const leftCell = leftRow[col];
      const rightCell = rightRow[col];
      
      if (leftCell && rightCell && areTextsEqual(leftCell.content, rightCell.content)) {
        matchingCells++;
      }
    }
  }

  return totalCells > 0 ? matchingCells / totalCells : 0;
};

// Create placeholder element for missing content
const createPlaceholderElement = (originalElement, changeType) => {
  const placeholderText = generatePlaceholderText(originalElement);
  
  return {
    type: 'placeholder',
    originalType: originalElement.type,
    content: placeholderText,
    html: '',
    node: null,
    index: originalElement.index,
    highlight: `empty-space-${changeType}`,
    placeholderText,
    originalElement
  };
};

// Generate descriptive placeholder text
const generatePlaceholderText = (element) => {
  switch (element.type) {
    case 'table':
      return `Table (${element.rows}×${element.cols}): ${element.content.substring(0, 50)}${element.content.length > 50 ? '...' : ''}`;
    case 'image':
      return `Image: ${element.alt || 'Untitled'} (${element.width || '?'}×${element.height || '?'})`;
    case 'list':
      return `${element.tagName.toUpperCase()} List (${element.itemCount} items): ${element.items[0]?.substring(0, 30) || ''}${element.items[0]?.length > 30 ? '...' : ''}`;
    case 'paragraph':
      return `${element.tagName.toUpperCase()}: ${element.content.substring(0, 50)}${element.content.length > 50 ? '...' : ''}`;
    default:
      return `${element.type}: ${element.content.substring(0, 50)}${element.content.length > 50 ? '...' : ''}`;
  }
};

// Apply comprehensive changes to document div
const applyComprehensiveChangesToDiv = (container, processedElements) => {
  container.innerHTML = '';
  
  processedElements.forEach(element => {
    let newElement;
    
    if (element.type === 'placeholder') {
      // Create placeholder element
      newElement = document.createElement('div');
      newElement.classList.add('git-line-placeholder');
      
      if (element.highlight === 'empty-space-added') {
        newElement.classList.add('placeholder-added');
        newElement.innerHTML = `<span style="color: #166534; font-style: italic; opacity: 0.8; font-weight: 500;">+ ${element.placeholderText}</span>`;
      } else if (element.highlight === 'empty-space-removed') {
        newElement.classList.add('placeholder-removed');
        newElement.innerHTML = `<span style="color: #991b1b; font-style: italic; opacity: 0.8; font-weight: 500;">- ${element.placeholderText}</span>`;
      }
    } else if (element.node) {
      // Use existing element
      newElement = element.node.cloneNode(true);
      
      // Apply highlighting based on changes
      switch (element.highlight) {
        case 'added':
          newElement.classList.add('git-line-added');
          if (element.type === 'table') newElement.classList.add('git-table-added');
          if (element.type === 'image') newElement.classList.add('git-image-added');
          break;
        case 'removed':
          newElement.classList.add('git-line-removed');
          if (element.type === 'table') newElement.classList.add('git-table-removed');
          if (element.type === 'image') newElement.classList.add('git-image-removed');
          break;
        case 'modified':
          newElement.classList.add('git-line-modified');
          if (element.type === 'table') newElement.classList.add('git-table-modified');
          if (element.type === 'image') newElement.classList.add('git-image-modified');
          
          // Apply processed HTML for text content
          if (element.processedHtml && element.type !== 'table' && element.type !== 'image') {
            newElement.innerHTML = element.processedHtml;
          }
          
          // Apply table cell highlighting
          if (element.type === 'table' && element.tableComparison) {
            applyTableCellHighlighting(newElement, element.tableComparison);
          }
          break;
      }
    } else {
      // Create new element
      newElement = document.createElement(element.tagName || 'div');
      newElement.innerHTML = element.processedHtml || element.html;
    }
    
    container.appendChild(newElement);
  });
};

// Apply table cell highlighting based on comparison results
const applyTableCellHighlighting = (tableElement, tableComparison) => {
  const rows = tableElement.querySelectorAll('tr');
  
  tableComparison.changes.forEach(change => {
    if (change.type === 'cell' && change.row && change.col) {
      const rowIndex = change.row - 1;
      const colIndex = change.col - 1;
      
      if (rows[rowIndex]) {
        const cells = rows[rowIndex].querySelectorAll('td, th');
        const cell = cells[colIndex];
        
        if (cell) {
          switch (change.status) {
            case 'ADDED':
              cell.classList.add('git-cell-added');
              break;
            case 'REMOVED':
              cell.classList.add('git-cell-removed');
              break;
            case 'MODIFIED':
              cell.classList.add('git-cell-modified');
              if (change.diffHtml) {
                cell.innerHTML = change.diffHtml;
              }
              break;
          }
        }
      }
    } else if (change.type === 'row' && change.row) {
      const rowIndex = change.row - 1;
      if (rows[rowIndex]) {
        switch (change.status) {
          case 'ADDED':
            rows[rowIndex].classList.add('git-row-added');
            break;
          case 'REMOVED':
            rows[rowIndex].classList.add('git-row-removed');
            break;
        }
      }
    }
  });
};

// Generate comprehensive detailed report
const generateComprehensiveDetailedReport = (leftProcessed, rightProcessed, tableChanges, imageChanges) => {
  const lines = [];
  const tables = [];
  const images = [];

  // Process line-by-line changes
  const maxElements = Math.max(leftProcessed.length, rightProcessed.length);
  
  for (let i = 0; i < maxElements; i++) {
    const leftEl = leftProcessed[i];
    const rightEl = rightProcessed[i];
    
    if (leftEl && rightEl) {
      let status = 'UNCHANGED';
      let diffHtml = '';
      let formatChanges = [];
      
      if (leftEl.highlight === 'modified' || rightEl.highlight === 'modified') {
        status = 'MODIFIED';
        diffHtml = createInlineDiff(leftEl.content, rightEl.content);
        formatChanges.push('Content modified');
        
        if (leftEl.type !== rightEl.type) {
          formatChanges.push(`Element type changed: ${leftEl.type} → ${rightEl.type}`);
        }
      } else if (leftEl.highlight === 'added' || rightEl.highlight === 'added') {
        status = 'ADDED';
        diffHtml = `<span class="git-inline-added">${escapeHtml(rightEl.content)}</span>`;
        formatChanges.push('Element added');
      } else if (leftEl.highlight === 'removed' || rightEl.highlight === 'removed') {
        status = 'REMOVED';
        diffHtml = `<span class="git-inline-removed">${escapeHtml(leftEl.content)}</span>`;
        formatChanges.push('Element removed');
      } else {
        diffHtml = escapeHtml(leftEl.content);
      }
      
      lines.push({
        v1: leftEl.type !== 'placeholder' ? String(i + 1) : '',
        v2: rightEl.type !== 'placeholder' ? String(i + 1) : '',
        status,
        diffHtml,
        formatChanges,
        elementType: leftEl.type || rightEl.type
      });
    } else if (leftEl && !rightEl) {
      lines.push({
        v1: String(i + 1),
        v2: '',
        status: 'REMOVED',
        diffHtml: `<span class="git-inline-removed">${escapeHtml(leftEl.content)}</span>`,
        formatChanges: ['Element removed'],
        elementType: leftEl.type
      });
    } else if (!leftEl && rightEl) {
      lines.push({
        v1: '',
        v2: String(i + 1),
        status: 'ADDED',
        diffHtml: `<span class="git-inline-added">${escapeHtml(rightEl.content)}</span>`,
        formatChanges: ['Element added'],
        elementType: rightEl.type
      });
    }
  }

  // Add table changes to detailed report
  tableChanges.forEach(change => {
    tables.push({
      table: change.row ? `Row ${change.row}` : 'Structure',
      row: change.row,
      col: change.col,
      status: change.status,
      diffHtml: change.diffHtml || escapeHtml(change.content || '')
    });
  });

  // Add image changes to detailed report
  imageChanges.forEach(change => {
    images.push({
      index: change.index,
      status: change.status,
      changes: change.changes
    });
  });

  return { lines, tables, images };
};

// Perform word-level diff between two HTML contents
const performWordLevelDiff = (leftHtml, rightHtml) => {
  const leftText = extractPlainText(leftHtml);
  const rightText = extractPlainText(rightHtml);
  
  const dmp = new diff_match_patch();
  const diffs = dmp.diff_main(leftText, rightText);
  dmp.diff_cleanupSemantic(diffs);
  
  const leftHighlighted = applyDiffHighlighting(diffs, 'left');
  const rightHighlighted = applyDiffHighlighting(diffs, 'right');
  
  return { leftHighlighted, rightHighlighted };
};

// Apply diff highlighting for mutual comparison
const applyDiffHighlighting = (diffs, side) => {
  let html = '';
  
  diffs.forEach(diff => {
    const [operation, text] = diff;
    
    if (operation === 0) {
      // Unchanged text
      html += escapeHtml(text);
    } else if (operation === 1) {
      // Added text
      if (side === 'right') {
        html += `<span class="git-inline-added">${escapeHtml(text)}</span>`;
      } else {
        html += `<span class="git-inline-placeholder" style="color: #22c55e; font-style: italic; opacity: 0.7; background: #f0fdf4; padding: 1px 3px; border-radius: 2px;">[+${escapeHtml(text)}]</span>`;
      }
    } else if (operation === -1) {
      // Removed text
      if (side === 'left') {
        html += `<span class="git-inline-removed">${escapeHtml(text)}</span>`;
      } else {
        html += `<span class="git-inline-placeholder" style="color: #ef4444; font-style: italic; opacity: 0.7; background: #fef2f2; padding: 1px 3px; border-radius: 2px;">[-${escapeHtml(text)}]</span>`;
      }
    }
  });
  
  return html;
};

// Text similarity and equality functions
const getTextSimilarity = (text1, text2) => {
  if (!text1 && !text2) return 1;
  if (!text1 || !text2) return 0;
  
  const dmp = new diff_match_patch();
  const diffs = dmp.diff_main(text1, text2);
  
  let totalLength = Math.max(text1.length, text2.length);
  let unchangedLength = 0;
  
  diffs.forEach(diff => {
    if (diff[0] === 0) {
      unchangedLength += diff[1].length;
    }
  });
  
  return totalLength > 0 ? unchangedLength / totalLength : 0;
};

const areTextsEqual = (text1, text2) => {
  const normalize = (text) => text.trim().replace(/\s+/g, ' ').toLowerCase();
  return normalize(text1) === normalize(text2);
};

const htmlToDiv = (html) => {
  if (!html) return document.createElement("div");
  
  const d = document.createElement("div");
  try {
    d.innerHTML = html;
  } catch (error) {
    console.warn('Error parsing HTML:', error);
  }
  return d;
};

const extractPlainText = (html) => {
  if (!html) return "";
  
  const tempDiv = document.createElement("div");
  try {
    tempDiv.innerHTML = html;
  } catch (error) {
    console.warn('Error extracting plain text:', error);
    return "";
  }
  return tempDiv.textContent || "";
};

export const renderHtmlDifferences = (diffs) => {
  return diffs.map((d) => d.content).join("");
};

export const highlightDifferences = (diffs) => {
  return diffs
    .map((diff) => {
      switch (diff.type) {
        case "insert":
          return `<span class=\"diff-insert\">${escapeHtml(
            diff.content
          )}</span>`;
        case "delete":
          return `<span class=\"diff-delete\">${escapeHtml(
            diff.content
          )}</span>`;
        default:
          return escapeHtml(diff.content);
      }
    })
    .join("");
};

const escapeHtml = (text) => {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
};

// Create inline diff for detailed report
const createInlineDiff = (leftText, rightText) => {
  const dmp = new diff_match_patch();
  const diffs = dmp.diff_main(leftText || "", rightText || "");
  dmp.diff_cleanupSemantic(diffs);
  
  return diffs.map(diff => {
    const [operation, text] = diff;
    const escaped = escapeHtml(text);
    
    if (operation === 1) return `<span class="git-inline-added">${escaped}</span>`;
    if (operation === -1) return `<span class="git-inline-removed">${escaped}</span>`;
    return escaped;
  }).join("");
};